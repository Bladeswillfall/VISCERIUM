from __future__ import annotations

import json
import os
import re
import select
import shutil
import signal
import subprocess
import sys
import termios
import time
import tty
import textwrap
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .activity import load_activity
from .config import ROOT, runs_dir
from .config import registry as load_registry, policies as load_policies
from .model_info import identity_label, provider_identity
from .providers import ProviderError
from .routing import route
from .usage import run_usage
from .control import pending as pending_controls, request as request_control
from .capabilities import evidence_summary

CSI = "\x1b["
RESET = CSI + "0m"
BOLD = CSI + "1m"
DIM = CSI + "2m"
GREEN = CSI + "32m"
YELLOW = CSI + "33m"
RED = CSI + "31m"
CYAN = CSI + "36m"
BLUE = CSI + "34m"
MAGENTA = CSI + "35m"
GRAY = CSI + "90m"
REVERSE = CSI + "7m"
HIDE_CURSOR = CSI + "?25l"
SHOW_CURSOR = CSI + "?25h"
ENABLE_MOUSE = CSI + "?1000h" + CSI + "?1006h"
DISABLE_MOUSE = CSI + "?1000l" + CSI + "?1006l"
CLEAR = CSI + "2J" + CSI + "H"
HOME_CURSOR = CSI + "H"
ERASE_LINE = CSI + "K"
ERASE_BELOW = CSI + "J"
SYNC_UPDATE_START = CSI + "?2026h"
SYNC_UPDATE_END = CSI + "?2026l"
SPINNER = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"
VERSION = "0.5"


def _color(text: str, code: str) -> str:
    if not sys.stdout.isatty() or os.environ.get("NO_COLOR"):
        return text
    return f"{code}{text}{RESET}"


def _clear() -> None:
    if sys.stdout.isatty():
        sys.stdout.write(CLEAR)
        sys.stdout.flush()


def _draw_frame(frame: str) -> None:
    """Replace a live dashboard frame without blanking the terminal first."""
    if not sys.stdout.isatty():
        print(frame)
        return
    output = [SYNC_UPDATE_START, HOME_CURSOR]
    for line in frame.splitlines():
        output.extend((line, ERASE_LINE, "\n"))
    output.extend((ERASE_BELOW, SYNC_UPDATE_END))
    sys.stdout.write("".join(output))
    sys.stdout.flush()


def _term_size() -> tuple[int, int]:
    size = shutil.get_terminal_size((110, 34))
    return max(78, min(180, size.columns)), max(24, size.lines)


def _term_width() -> int:
    return _term_size()[0]


def _safe_terminal_text(value: Any) -> str:
    return "".join(char if char >= " " and char != "\x7f" else " " for char in str(value))


def _short(text: str, width: int) -> str:
    text = " ".join(_safe_terminal_text(text).split())
    if len(text) <= width:
        return text
    return text[: max(0, width - 1)] + "…"


def _load_json(path: Path, default: Any = None) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _load_events(run_dir: Path) -> list[dict[str, Any]]:
    p = run_dir / "events.jsonl"
    if not p.exists():
        return []
    out: list[dict[str, Any]] = []
    try:
        with p.open("r", encoding="utf-8") as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except json.JSONDecodeError:
                    pass
    except OSError:
        pass
    return out


def _fmt_elapsed(seconds: float) -> str:
    seconds = max(0, int(seconds))
    if seconds < 60:
        return f"{seconds:02d}s"
    minutes, sec = divmod(seconds, 60)
    if minutes < 60:
        return f"{minutes:02d}:{sec:02d}"
    hours, minutes = divmod(minutes, 60)
    return f"{hours:d}:{minutes:02d}:{sec:02d}"


def _descendant_pids(root_pid: int) -> set[int]:
    if sys.platform != "linux":
        return {root_pid}
    ppid_map: dict[int, int] = {}
    proc = Path("/proc")
    try:
        for entry in proc.iterdir():
            if not entry.name.isdigit():
                continue
            try:
                stat = (entry / "stat").read_text()
                tail = stat.rsplit(")", 1)[1].strip().split()
                ppid_map[int(entry.name)] = int(tail[1])
            except Exception:
                continue
    except Exception:
        return {root_pid}

    result = {root_pid}
    changed = True
    while changed:
        changed = False
        for pid, ppid in ppid_map.items():
            if ppid in result and pid not in result:
                result.add(pid); changed = True
    return result


def _rss_mb(root_pid: int | None) -> float | None:
    if root_pid is None or sys.platform != "linux":
        return None
    total_kb = 0
    for pid in _descendant_pids(root_pid):
        try:
            for line in Path(f"/proc/{pid}/status").read_text().splitlines():
                if line.startswith("VmRSS:"):
                    total_kb += int(line.split()[1]); break
        except Exception:
            pass
    return total_kb / 1024.0


def _event_state(events: list[dict[str, Any]]) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    task_events: dict[str, dict[str, Any]] = {}
    chair: dict[str, Any] = {}
    for e in events:
        tid = e.get("task_id")
        typ = e.get("event")
        if tid:
            state = task_events.setdefault(tid, {})
            if typ == "task_provider_start":
                state.update({
                    "start": e.get("ts"), "provider": e.get("provider"), "attempt": e.get("attempt"),
                    "model": e.get("model"), "reasoning": e.get("reasoning")
                })
            elif typ == "task_provider_complete":
                state.update({
                    "complete": e.get("ts"), "duration_s": e.get("duration_s"), "provider": e.get("provider"),
                    "model": e.get("model") or state.get("model"), "reasoning": e.get("reasoning") or state.get("reasoning")
                })
            elif typ == "task_provider_failed":
                state.update({"failed": e.get("ts"), "error": e.get("error"), "provider": e.get("provider")})
        if typ == "chair_start":
            chair.update({
                "start": e.get("ts"), "provider": e.get("provider"),
                "model": e.get("model"), "reasoning": e.get("reasoning")
            })
        elif typ == "chair_complete":
            chair.update({
                "complete": e.get("ts"), "provider": e.get("provider"), "status": e.get("status"),
                "model": e.get("model") or chair.get("model"), "reasoning": e.get("reasoning") or chair.get("reasoning")
            })
        elif typ == "chair_failed":
            chair.update({"failed": e.get("ts"), "provider": e.get("provider"), "error": e.get("error")})
    return task_events, chair


def _human_event(e: dict[str, Any]) -> str:
    typ = e.get("event", "event")
    role = e.get("role") or e.get("task_id") or ""
    model = e.get("model")
    if typ == "mission_created": return f"Mission created ({e.get('preset', '')})"
    if typ == "task_provider_start": return f"{role} started — {model or e.get('provider', '')}"
    if typ == "task_provider_complete": return f"{role} completed in {_fmt_elapsed(float(e.get('duration_s', 0)))}"
    if typ == "task_provider_failed": return f"{role} provider failed: {_short(e.get('error', ''), 70)}"
    if typ == "writer_gate": return "Writer stage is waiting for approval"
    if typ == "chair_start": return f"Chair synthesis started — {model or e.get('provider', '')}"
    if typ == "chair_complete": return f"Chair completed ({e.get('status', '')})"
    if typ == "chair_failed": return f"Chair failed: {_short(e.get('error', ''), 70)}"
    if typ == "mission_interrupted": return "Mission interrupted by user"
    if typ == "mission_paused": return "Mission paused after the active stage"
    if typ == "control_requested": return f"User requested {e.get('kind', 'a control')}"
    if typ == "directive_routed": return "User directive routed to remaining relevant roles"
    if typ == "specialist_added": return f"Chair added {role}"
    if typ == "specialist_removed": return f"Removed {role}"
    return typ.replace("_", " ")


def _status_style(status: str, tick: int) -> tuple[str, str]:
    if status == "complete": return "✓", GREEN
    if status == "running": return SPINNER[tick % len(SPINNER)], CYAN
    if status == "awaiting_approval": return "!", YELLOW
    if status == "failed": return "✗", RED
    if status == "interrupted": return "■", RED
    return "·", GRAY


def _output_for(run_dir: Path, task_id: str) -> dict[str, Any]:
    return _load_json(run_dir / "outputs" / f"{task_id}.json", {}) or {}


def _model_display(ev: dict[str, Any], output: dict[str, Any] | None = None) -> str:
    output = output or {}
    identity = ((output.get("meta") or {}).get("identity") or {}) if isinstance(output, dict) else {}
    model = ev.get("model") or identity.get("model") or "?"
    effort = ev.get("reasoning") or identity.get("reasoning")
    label = f"{model} · {effort}" if effort else str(model)
    return _short(label, 30)


def _task_rows(mission: dict[str, Any]) -> list[dict[str, Any]]:
    rows = [{"kind": "task", **t} for t in mission.get("tasks", [])]
    rows.append({"kind": "chair", "id": "CHAIR", "role": "chair", "mode": "chair", "status": "pending"})
    return rows


def _activity_current(activity: list[dict[str, Any]]) -> str:
    for a in reversed(activity):
        if a.get("kind") not in {"identity", "usage", "message", "decision"}:
            return str(a.get("summary") or "")
    return "Waiting for observable activity…"


def _inspector_lines(run_dir: Path, row: dict[str, Any], ev: dict[str, Any], width: int) -> list[str]:
    registry = load_registry()
    role_name = row.get("role", "chair")
    role = registry["roles"].get(role_name, registry["roles"].get("chair", {}))
    is_chair = row.get("kind") == "chair"
    task_id = row.get("id", "CHAIR")
    activity = load_activity(run_dir / "activity" / f"{task_id}.jsonl", limit=50)

    if is_chair:
        output = _load_json(run_dir / "chair.json", {}) or {}
        result = output.get("result") or {}
    else:
        output = _output_for(run_dir, task_id)
        result = output.get("result") or {}

    identity = ((output.get("meta") or {}).get("identity") or {}) if isinstance(output, dict) else {}
    model = ev.get("model") or identity.get("model") or "not resolved yet"
    effort = ev.get("reasoning") or identity.get("reasoning") or "—"
    provider = ev.get("provider") or output.get("provider") or "—"

    lines = [
        _color("Inspector", BOLD + CYAN) + f"  {_color(task_id, BOLD)} · {role.get('title', role_name)}",
        f"Model     {_color(str(model), CYAN)}   reasoning={effort}   provider={provider}",
    ]
    skills = role.get("core_skills") or []
    mcps = role.get("mcps") or []
    if skills:
        lines.append("Skills    " + _short(", ".join(skills), width - 10))
    if mcps:
        lines.append("MCPs      " + _short(", ".join(mcps), width - 10))

    # Latest plan/todo from Codex's public JSONL todo event.
    latest_todo = next((a for a in reversed(activity) if a.get("kind") == "todo"), None)
    if latest_todo and latest_todo.get("items"):
        lines += ["", _color("Plan", BOLD)]
        for item in latest_todo["items"][:5]:
            mark = "✓" if item.get("completed") else "·"
            lines.append(f"  {mark} {_short(item.get('text',''), width - 5)}")

    lines += ["", _color("Live activity", BOLD)]
    observable = [a for a in activity if a.get("kind") not in {"identity", "message", "decision"}]
    if observable:
        for a in observable[-6:]:
            lines.append("  " + _color("›", GRAY) + " " + _short(a.get("summary", ""), width - 5))
    else:
        lines.append("  " + _color(_activity_current(activity), DIM))

    if result:
        lines += ["", _color("Decision / result", BOLD)]
        headline = result.get("recommendation") or result.get("summary") or result.get("decision") or ""
        if headline:
            lines.append("  " + _short(headline, width - 3))
        block = "  BLOCKING" if result.get("blocking") else ""
        lines.append("  " + evidence_summary(result) + (_color(block, RED) if block else ""))
        evidence = result.get("evidence") or []
        if evidence:
            lines.append(_color("  Evidence", BOLD))
            for item in evidence[:3]:
                if isinstance(item, dict):
                    claim = item.get("claim") or str(item)
                    source = item.get("source")
                    text = f"{claim}" + (f" [{source}]" if source else "")
                else:
                    text = str(item)
                lines.append("    - " + _short(text, width - 7))
        blockers = result.get("blockers") or result.get("risks") or []
        if blockers:
            lines.append(_color("  Risks / blockers", BOLD))
            for item in blockers[:3]:
                lines.append("    - " + _short(str(item), width - 7))

    latest_usage = next((a.get("usage") for a in reversed(activity) if a.get("kind") == "usage" and a.get("usage")), None)
    if isinstance(latest_usage, dict):
        lines += ["", _color("Usage", BOLD)]
        lines.append(
            "  input={:,}  cached={:,}  output={:,}  reasoning={:,}".format(
                int(latest_usage.get("input_tokens", 0)),
                int(latest_usage.get("cached_input_tokens", 0)),
                int(latest_usage.get("output_tokens", 0)),
                int(latest_usage.get("reasoning_output_tokens", 0)),
            )
        )

    lines += ["", _color("Private chain-of-thought is intentionally not displayed; this pane shows observable work, plans, evidence and decisions.", DIM)]
    return lines


def render_dashboard(
    run_dir: Path, worker_pid: int | None = None, tick: int = 0,
    selected: int = 0, inspector: bool = True, worker_exit_code: int | None = None
) -> str:
    width, height = _term_size()
    mission = _load_json(run_dir / "mission.json", {}) or {}
    events = _load_events(run_dir)
    task_ev, chair_ev = _event_state(events)
    tasks = mission.get("tasks", [])
    rows = _task_rows(mission)
    worker_failed = worker_exit_code is not None and worker_exit_code != 0
    selected = max(0, min(selected, len(rows) - 1))
    now = time.time()

    done_tasks = sum(1 for t in tasks if t.get("status") == "complete")
    chair_done = bool(chair_ev.get("complete")) or (run_dir / "chair.json").exists()
    total_units = len(tasks) + 1
    done_units = done_tasks + (1 if chair_done else 0)
    bar_width = 24
    filled = int(bar_width * done_units / max(1, total_units))
    bar = "█" * filled + "░" * (bar_width - filled)

    rss = _rss_mb(worker_pid)
    rss_text = f"  RSS {rss:,.0f} MB" if rss is not None else ""
    title = f" COUNCIL OS {VERSION}  •  {ROOT.name} "
    border = "─" * width

    lines: list[str] = [
        _color(title, BOLD + CYAN), _color(border, GRAY),
        f"Run     {_color(mission.get('run_id', run_dir.name), BOLD)}",
        f"Preset  {_color(mission.get('preset', '?'), MAGENTA)}    Data  {mission.get('data_class', '?')}",
        f"Status  {_color('failed' if worker_failed else mission.get('status', '?'), CYAN)}{rss_text}",
        f"Mission {_short(mission.get('task', ''), width - 8)}", "",
        f"Progress [{_color(bar, BLUE)}] {done_units}/{total_units}", "",
        _color("Specialists", BOLD),
    ]

    for idx, t in enumerate(tasks):
        tid = t.get("id", "?")
        st = t.get("status", "pending")
        ev = task_ev.get(tid, {})
        output = _output_for(run_dir, tid)
        icon, style = _status_style(st, tick)
        if st == "running" and ev.get("start"):
            elapsed = _fmt_elapsed(now - float(ev["start"]))
        elif ev.get("duration_s") is not None:
            elapsed = _fmt_elapsed(float(ev["duration_s"]))
        elif st == "awaiting_approval":
            elapsed = "approval"
        else:
            elapsed = ""
        role = t.get("role", "?").replace("_", " ")
        model = _model_display(ev, output)
        prefix = ">" if idx == selected else " "
        line = f"{prefix} {_color(icon, style)} {tid:<4} {role:<27.27} {st:<18.18} {model:<30.30} {elapsed:>8}"
        if idx == selected:
            line = _color(line, REVERSE)
        lines.append(line)

    chair_idx = len(tasks)
    if chair_ev.get("start") and not chair_ev.get("complete") and not chair_ev.get("failed"):
        chair_status = "running"; chair_elapsed = _fmt_elapsed(now - float(chair_ev["start"]))
    elif chair_ev.get("complete"):
        chair_status = "complete"
        chair_elapsed = _fmt_elapsed(float(chair_ev.get("complete", now)) - float(chair_ev.get("start", chair_ev.get("complete", now))))
    elif mission.get("status") in {"complete", "blocked", "partial", "needs_human"} and (run_dir / "chair.json").exists():
        chair_status = "complete"; chair_elapsed = ""
    else:
        chair_status = "pending"; chair_elapsed = ""
    icon, style = _status_style(chair_status, tick)
    chair_output = _load_json(run_dir / "chair.json", {}) or {}
    chair_model = _model_display(chair_ev, chair_output)
    prefix = ">" if chair_idx == selected else " "
    line = f"{prefix} {_color(icon, style)} CHAIR {'chair synthesis':<27.27} {chair_status:<18.18} {chair_model:<30.30} {chair_elapsed:>8}"
    if chair_idx == selected:
        line = _color(line, REVERSE)
    lines.append(line)

    if inspector:
        selected_row = rows[selected]
        selected_ev = chair_ev if selected_row["kind"] == "chair" else task_ev.get(selected_row["id"], {})
        lines += ["", _color("─" * width, GRAY)]
        lines += _inspector_lines(run_dir, selected_row, selected_ev, width)
    else:
        lines += ["", _color("Activity", BOLD)]
        for e in events[-6:]:
            lines.append("  " + _color("›", GRAY) + " " + _short(_human_event(e), width - 5))
        if not events:
            lines.append("  No events yet.")

    lines += ["", _color(border, GRAY)]
    status = mission.get("status")
    controls = pending_controls(run_dir)
    if worker_failed or mission.get("error"):
        detail = mission.get("error") or f"Worker exited with code {worker_exit_code}"
        lines.append(_color(_short(detail, width), RED))
        lines.append("Log: logs/orchestrator.log (inside this run)")
        lines.append("Enter returns from the failed worker." if worker_failed else
                     "↑/↓ select · i inspector · Enter results · q exits watch")
    elif status == "paused":
        lines.append(_color("Paused safely after the active stage. Resume when ready.", YELLOW))
    elif status == "awaiting_approval":
        lines.append(_color("Writer gate reached. ↑/↓ or click a specialist to inspect · Enter continue to approval prompt.", YELLOW))
    elif status in {"complete", "blocked", "partial", "needs_human", "failed", "interrupted"}:
        lines.append("↑/↓ or click row select · i toggle inspector · Enter opens full results")
    else:
        suffix = " · pause requested" if any(item.get("kind") == "pause" for item in controls) else ""
        lines.append(_color("↑/↓ or click row select · a add · d directive · p pause · x force-stop · i/Enter inspector" + suffix, DIM))

    # Keep the rendering inside the terminal where possible.
    if len(lines) > height - 1:
        header_keep = 10 + len(tasks) + 1
        if inspector and len(lines) > height - 1:
            # Preserve header/roster/footer and truncate inspector middle.
            footer = lines[-4:] if worker_failed or mission.get("error") else lines[-2:]
            lines = lines[:header_keep] + lines[header_keep: max(header_keep, height - 1 - len(footer))] + footer
    return "\n".join(lines)


@contextmanager
def _cbreak_terminal():
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        yield
        return
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    try:
        tty.setcbreak(fd)
        yield
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)


@contextmanager
def _interactive_terminal():
    with _cbreak_terminal():
        if sys.stdin.isatty() and sys.stdout.isatty():
            sys.stdout.write(ENABLE_MOUSE); sys.stdout.flush()
        try:
            yield
        finally:
            if sys.stdin.isatty() and sys.stdout.isatty():
                sys.stdout.write(DISABLE_MOUSE); sys.stdout.flush()


@dataclass(frozen=True)
class MouseEvent:
    button: int
    column: int
    row: int
    release: bool


def _parse_terminal_input(sequence: bytes) -> str | MouseEvent | None:
    text = sequence.decode(errors="ignore")
    mouse = re.fullmatch(r"\x1b\[<(\d+);(\d+);(\d+)([Mm])", text)
    if mouse:
        button, column, row = (int(mouse.group(i)) for i in range(1, 4))
        return MouseEvent(button, column, row, mouse.group(4) == "m")
    if text.endswith("A"): return "up"
    if text.endswith("B"): return "down"
    if "[5~" in text: return "pageup"
    if "[6~" in text: return "pagedown"
    if text == "\x1b": return "esc"
    if text in {"\r", "\n"}: return "enter"
    if text == "\x03": raise KeyboardInterrupt
    return text.lower() or None


def _read_input() -> str | MouseEvent | None:
    if not sys.stdin.isatty():
        return None
    ready, _, _ = select.select([sys.stdin], [], [], 0)
    if not ready:
        return None
    sequence = os.read(sys.stdin.fileno(), 1)
    if sequence == b"\x1b":
        time.sleep(0.005)
        while select.select([sys.stdin], [], [], 0)[0] and len(sequence) < 32:
            sequence += os.read(sys.stdin.fileno(), 1)
    return _parse_terminal_input(sequence)


def _dashboard_mouse_action(event: MouseEvent, task_count: int) -> tuple[str, int | None] | None:
    if event.button & 64:
        return ("up" if event.button & 1 == 0 else "down", None)
    if event.release or event.button & 3 not in {0, 2}:
        return None
    index = event.row - 11  # The first specialist row is terminal row 11.
    if 0 <= index < task_count:
        return ("select" if event.button & 3 == 0 else "toggle", index)
    return None


def _mark_interrupted(run_dir: Path) -> None:
    p = run_dir / "mission.json"
    mission = _load_json(p, {}) or {}
    mission["status"] = "interrupted"
    try:
        p.write_text(json.dumps(mission, indent=2) + "\n", encoding="utf-8")
        with (run_dir / "events.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps({"ts": time.time(), "event": "mission_interrupted"}) + "\n")
    except Exception:
        pass


def _mark_force_stopped(run_dir: Path) -> None:
    p = run_dir / "mission.json"
    mission = _load_json(p, {}) or {}
    for task in mission.get("tasks", []):
        if task.get("status") == "running":
            task["status"] = "interrupted"
            task["error"] = "Force-stopped by user; requeued on resume."
    mission["status"] = "paused"
    try:
        p.write_text(json.dumps(mission, indent=2) + "\n", encoding="utf-8")
        with (run_dir / "events.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps({"ts": time.time(), "event": "mission_force_stopped"}) + "\n")
    except Exception:
        pass


def _multiline_prompt(label: str, terminator: str = "") -> str:
    """Read a paste-friendly message while the dashboard is in cbreak mode."""
    if not sys.stdin.isatty():
        return ""
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    cooked = termios.tcgetattr(fd)
    cooked[3] |= termios.ICANON | termios.ECHO
    instruction = f"{terminator} on its own submits; Ctrl-C cancels" if terminator else "blank line submits"
    sys.stdout.write(SHOW_CURSOR + "\n" + label + f" ({instruction})\n")
    sys.stdout.flush()
    try:
        termios.tcsetattr(fd, termios.TCSADRAIN, cooked)
        lines = []
        while True:
            line = input("> ")
            if line.strip() == terminator:
                break
            lines.append(line)
        return "\n".join(lines).strip()
    except (EOFError, KeyboardInterrupt):
        return ""
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)
        sys.stdout.write(SHOW_CURSOR if old[3] & termios.ICANON else HIDE_CURSOR)
        sys.stdout.flush()


def _staffing_review(run_dir: Path) -> bool:
    """Let the user approve the initial group before any provider starts."""
    from .mission import _staffing_providers, add_specialist, remove_specialist, set_specialist_provider

    if not sys.stdin.isatty() or (_load_json(run_dir / "mission.json", {}) or {}).get("status") != "planned":
        return True
    registry, policies = load_registry(), load_policies()
    while True:
        mission = _load_json(run_dir / "mission.json", {}) or {}
        assignments = (mission.get("staffing") or {}).get("assignments", {})
        _clear()
        print(_color("Council group review", BOLD + CYAN))
        print("Approve or change the initial specialist group before any work starts.\n")
        for task in mission.get("tasks", []):
            provider = assignments.get(task["id"], task.get("staffing_provider", "—"))
            identity = provider_identity(provider, registry, ROOT) if provider in registry["providers"] else {}
            model = "native probes (no model)" if task.get("probe_mcps") else identity_label(identity) if identity else "—"
            print(f"  {task['id']:<4} {task['role']:<27.27} {task['mode']:<8} {model}")
        print("\n[a] add specialist  [r] remove pending  [e] change model  [Enter] approve  [q] cancel")
        action = input("group › ").strip().lower()
        if not action:
            return True
        if action == "q":
            return False
        if action == "a":
            requested = input("Role id, or describe the specialist you need › ").strip()
            if not requested:
                continue
            role = requested if requested in registry["roles"] else None
            if role is None:
                suggestion = route(requested, registry, policies)
                roles = [item["role"] for stage in registry["presets"][suggestion["preset"]] for item in stage if item["role"] not in {"chair", "dispatcher"}]
                print("Suggested roles:", ", ".join(dict.fromkeys(roles)))
                role = input("Choose role id (blank cancels) › ").strip()
            try:
                if role:
                    add_specialist(run_dir, role, registry, policies, requested_by="user")
            except (ValueError, ProviderError) as exc:
                input(f"Cannot add specialist: {exc}. Press Enter…")
        elif action == "r":
            task_id = input("Pending task id to remove › ").strip().upper()
            try:
                remove_specialist(run_dir, task_id)
            except ValueError as exc:
                input(f"Cannot remove specialist: {exc}. Press Enter…")
        elif action == "e":
            task_id = input("Pending task id to restaff › ").strip().upper()
            task = next((item for item in mission.get("tasks", []) if item["id"] == task_id), None)
            if not task:
                input("Unknown task. Press Enter…")
                continue
            if task.get("probe_mcps"):
                input("Native probe tasks do not use a model. Press Enter…")
                continue
            allowed = _staffing_providers(registry["roles"][task["role"]], registry, mission["data_class"], task["mode"] == "writer")
            print("Eligible providers:", ", ".join(allowed))
            provider = input("Provider id › ").strip()
            try:
                set_specialist_provider(run_dir, task_id, provider, registry)
            except ValueError as exc:
                input(f"Cannot change provider: {exc}. Press Enter…")


def _spawn_worker(run_id: str, execute_writers: bool = False, mock: bool = False) -> subprocess.Popen:
    log_dir = runs_dir() / run_id / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    log = (log_dir / "orchestrator.log").open("a", encoding="utf-8")
    argv = [sys.executable, "-m", "council_runtime.worker", run_id]
    if execute_writers: argv.append("--execute-writers")
    if mock: argv.append("--mock")
    proc = subprocess.Popen(
        argv, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
        start_new_session=True, text=True,
    )
    proc._council_log_handle = log  # type: ignore[attr-defined]
    return proc


def _stop_worker(proc: subprocess.Popen) -> None:
    if proc.poll() is not None: return
    try:
        os.killpg(proc.pid, signal.SIGTERM); proc.wait(timeout=5)
    except Exception:
        try: os.killpg(proc.pid, signal.SIGKILL)
        except Exception: proc.kill()


def watch_process(run_dir: Path, proc: subprocess.Popen, refresh: float = 0.20) -> int:
    tick = 0; selected = 0; inspector = True; finished = False
    sys.stdout.write(HIDE_CURSOR); sys.stdout.flush()
    try:
        with _interactive_terminal():
            _clear()
            while True:
                if proc.poll() is not None:
                    finished = True
                mission = _load_json(run_dir / "mission.json", {}) or {}
                count = len(mission.get("tasks", [])) + 1
                selected = max(0, min(selected, max(0, count - 1)))
                _draw_frame(render_dashboard(run_dir, proc.pid if not finished else None, tick, selected, inspector,
                                             worker_exit_code=proc.returncode if finished else None))

                key = _read_input()
                if isinstance(key, MouseEvent):
                    action = _dashboard_mouse_action(key, count)
                    if action:
                        if action[0] == "up": selected = (selected - 1) % max(1, count)
                        elif action[0] == "down": selected = (selected + 1) % max(1, count)
                        elif action[0] == "select": selected, inspector = int(action[1]), True
                        elif action[0] == "toggle": selected, inspector = int(action[1]), not inspector
                    key = None
                if key == "up": selected = (selected - 1) % max(1, count)
                elif key == "down": selected = (selected + 1) % max(1, count)
                elif key in {"i"}: inspector = not inspector
                elif key == "p" and not finished:
                    request_control(run_dir, "pause")
                elif key == "d" and not finished:
                    message = _multiline_prompt("New Council directive")
                    if message:
                        scope = _multiline_prompt("Type scope to queue this for the next sprint, or leave blank for this run")
                        request_control(run_dir, "scope_change" if scope.strip().lower() == "scope" else "directive", message=message)
                elif key == "a" and not finished:
                    message = _multiline_prompt("Request an additional specialist (role id or need)")
                    if message:
                        registry = load_registry()
                        request_control(
                            run_dir, "add_specialist", message=message,
                            role=message if message in registry["roles"] else None,
                        )
                elif key == "x" and not finished:
                    confirm = _multiline_prompt("Type FORCE STOP to terminate active providers")
                    if confirm == "FORCE STOP":
                        _stop_worker(proc)
                        _mark_force_stopped(run_dir)
                        return 130
                elif key == "enter":
                    if finished: break
                    inspector = not inspector

                if finished and not sys.stdin.isatty(): break
                tick += 1; time.sleep(refresh)
        return int(proc.returncode or 0)
    except KeyboardInterrupt:
        _stop_worker(proc); _mark_interrupted(run_dir)
        _clear(); print(render_dashboard(run_dir, None, tick, selected, inspector))
        print(_color("\nCouncil run stopped.", RED)); return 130
    finally:
        sys.stdout.write(SHOW_CURSOR); sys.stdout.flush()
        h = getattr(proc, "_council_log_handle", None)
        if h:
            try: h.close()
            except Exception: pass



def _wrap_lines(text: Any, width: int, indent: str = "") -> list[str]:
    raw = _safe_terminal_text(text or "").strip()
    if not raw:
        return []
    usable = max(20, width - len(indent))
    lines: list[str] = []
    for paragraph in raw.splitlines() or [raw]:
        paragraph = paragraph.strip()
        if not paragraph:
            lines.append("")
            continue
        wrapped = textwrap.wrap(paragraph, usable, replace_whitespace=True, drop_whitespace=True) or [""]
        lines.extend(indent + x for x in wrapped)
    return lines


def _result_document(run_dir: Path, width: int) -> list[str]:
    mission = _load_json(run_dir / "mission.json", {}) or {}
    chair = _load_json(run_dir / "chair.json", {}) or {}
    result = chair.get("result") or {}
    lines: list[str] = [
        _color(f"COUNCIL OS {VERSION}  •  RESULTS", BOLD + CYAN),
        _color("─" * width, GRAY),
        f"Run      {mission.get('run_id', run_dir.name)}",
        f"Execution {mission.get('status', '?')}    Preset {mission.get('preset', '?')}",
        "Completion records a finished review. Acceptance requires validation evidence.",
        f"Mission  {_safe_terminal_text(mission.get('task', ''))}",
    ]
    if mission.get("parent_run_id"):
        lines.append(f"Continues {mission.get('parent_run_id')}")
    if mission.get("error"):
        lines += _wrap_lines(f"Execution error: {mission['error']}", width)
    if mission.get("integration"):
        lines += _wrap_lines(f"Edited checkout: {mission['integration']['worktree']}", width)
        lines += _wrap_lines(f"Delivered HEAD: {mission['integration']['head']} (not merged)", width)
        paths = set()
        for task in mission.get("tasks", []):
            delivery = task.get("delivery") or {}
            if delivery.get("commit"):
                paths.update(item["path"] for item in delivery["files"] if item["status"] != "D")
        for path in sorted(paths):
            target = Path(mission["integration"]["worktree"]) / path
            if target.is_file():
                lines += _wrap_lines(f"Delivered file: {target}", width)
    chair_probe = _load_json(run_dir / "CHAIR-capabilities.json", {})
    if chair_probe:
        from .probes import probe_text
        lines += ["", "Chair capability acceptance"]
        lines += _wrap_lines(probe_text(chair_probe), width, "  ")
    if mission.get("next_sprint"):
        lines += ["", _color("NEXT SPRINT QUEUE", BOLD + YELLOW)]
        for ticket in mission["next_sprint"]:
            lines += _wrap_lines(ticket.get("message"), width, "  • ")

    if result:
        lines += ["", _color("CHAIR DECISION", BOLD + CYAN)]
        lines += _wrap_lines(result.get("decision"), width, "  ")
        lines += ["", _color("Rationale", BOLD)]
        lines += _wrap_lines(result.get("rationale"), width, "  ") or ["  —"]
        accepted = result.get("accepted_findings") or []
        if accepted:
            lines += ["", _color("Accepted findings", BOLD)]
            for item in accepted:
                wrapped = _wrap_lines(item, width - 2, "    ")
                if wrapped:
                    wrapped[0] = "  • " + wrapped[0].lstrip()
                    lines += wrapped
        rejected = result.get("rejected_findings") or []
        if rejected:
            lines += ["", _color("Rejected / deferred findings", BOLD)]
            for item in rejected:
                wrapped = _wrap_lines(item, width - 2, "    ")
                if wrapped:
                    wrapped[0] = "  • " + wrapped[0].lstrip()
                    lines += wrapped
        blockers = result.get("blockers") or []
        lines += ["", _color(f"BLOCKERS ({len(blockers)})", BOLD + (YELLOW if blockers else GREEN))]
        if blockers:
            for item in blockers:
                wrapped = _wrap_lines(item, width - 2, "    ")
                if wrapped:
                    wrapped[0] = "  ! " + wrapped[0].lstrip()
                    lines += wrapped
        else:
            lines.append("  None")
        next_actions = result.get("next_actions") or []
        lines += ["", _color("NEXT ACTIONS", BOLD)]
        if next_actions:
            for idx, item in enumerate(next_actions, 1):
                wrapped = _wrap_lines(item, width - 5, "     ")
                if wrapped:
                    wrapped[0] = f"  {idx}. " + wrapped[0].lstrip()
                    lines += wrapped
        else:
            lines.append("  None recorded")
        lines += ["", "Review outcome: " + ("findings require action" if result.get("blockers") else "see decision and validation evidence")]

    usage = run_usage(run_dir)
    rows = usage.get("rows") or []
    if rows:
        lines += ["", _color("TOKEN USAGE", BOLD + CYAN)]
        lines.append(f"  {'Unit':<8} {'Role':<24.24} {'Model':<22.22} {'Input':>11} {'Cached':>11} {'Output':>10} {'Reason':>10} {'API eq.':>10}")
        lines.append("  " + "─" * min(width - 2, 103))
        for row in rows:
            u = row.get("usage") or {}
            cost = row.get("api_equivalent_cost_usd")
            cost_text = f"${cost:.4f}" if cost is not None else "—"
            lines.append(
                f"  {str(row.get('id')):<8} {str(row.get('role')).replace('_',' '):<24.24} "
                f"{str(row.get('model')):<22.22} {int(u.get('input_tokens',0)):>11,} "
                f"{int(u.get('cached_input_tokens',0)):>11,} {int(u.get('output_tokens',0)):>10,} "
                f"{int(u.get('reasoning_output_tokens',0)):>10,} {cost_text:>10}"
            )
        total = usage.get("total") or {}
        c = usage.get("api_equivalent_cost_usd")
        ctext = f"${c:.4f}" if c is not None else "—"
        lines.append("  " + "─" * min(width - 2, 103))
        lines.append(
            f"  {'TOTAL':<8} {'':<24} {'':<22} {int(total.get('input_tokens',0)):>11,} "
            f"{int(total.get('cached_input_tokens',0)):>11,} {int(total.get('output_tokens',0)):>10,} "
            f"{int(total.get('reasoning_output_tokens',0)):>10,} {ctext:>10}"
        )
        lines += [
            _color("  API eq. is a standard API-price reference, not necessarily an actual Codex/ChatGPT charge.", DIM),
            _color("  It excludes tool-call fees, service-tier/regional multipliers and long-context surcharges.", DIM),
        ]

    lines += ["", _color("SPECIALIST FINDINGS", BOLD + CYAN)]
    for task in mission.get("tasks", []):
        probe = _load_json(run_dir / f"{task.get('id')}-capabilities.json", {})
        if probe:
            from .probes import probe_text
            lines += ["", f"{task.get('id')} capability acceptance"]
            lines += _wrap_lines(probe_text(probe), width, "  ")
        op = _load_json(run_dir / "outputs" / f"{task.get('id')}.json", {}) or {}
        r = op.get("result") or {}
        delivery = op.get("delivery") or {}
        if not r and not delivery and not task.get("error"):
            continue
        identity = (op.get("meta") or {}).get("identity") or {}
        model = identity.get("model") or op.get("provider") or "?"
        lines += ["", _color(f"{task.get('id')} · {task.get('role','').replace('_',' ')} · {model}", BOLD)]
        headline = r.get("recommendation") or r.get("summary") or ""
        lines += _wrap_lines(headline, width, "  ")
        if task.get("error"):
            lines += _wrap_lines("Error: " + task["error"], width, "  ")
        if delivery:
            lines += _wrap_lines(f"Changes: {len(delivery['files'])}. Commit: {delivery.get('commit', 'not delivered')}", width, "  ")
            lines += _wrap_lines("Manifest: " + delivery["manifest"], width, "  ")
            lines += _wrap_lines("Patch: " + delivery["patch"], width, "  ")
            lines += _wrap_lines("Validation is writer-reported, not independent acceptance.", width, "  ")
        risks = r.get("risks") or []
        if risks:
            lines.append("  Risks:")
            for item in risks:
                wrapped = _wrap_lines(item, width - 2, "    ")
                if wrapped:
                    wrapped[0] = "    - " + wrapped[0].lstrip()
                    lines += wrapped
        evidence = r.get("evidence") or []
        if evidence:
            lines.append("  Evidence:")
            for item in evidence:
                if isinstance(item, dict):
                    text = item.get("claim") or str(item)
                    source = item.get("source")
                    if source:
                        text += f" [{source}]"
                else:
                    text = str(item)
                wrapped = _wrap_lines(text, width - 2, "    ")
                if wrapped:
                    wrapped[0] = "    - " + wrapped[0].lstrip()
                    lines += wrapped
        lines.append("  " + evidence_summary(r) + (" · BLOCKING" if r.get("blocking") else ""))

    return lines


def results_view(run_dir: Path) -> str:
    """Print the complete report into normal terminal scrollback."""
    width = _term_width()
    print("\n".join(_result_document(run_dir, width)))
    print(_color("\nUse your terminal's scrollbar or mouse wheel to read the complete report.", DIM))
    while True:
        try:
            action = input("Council results [c continue · d dashboard · q exit] › ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            return "exit"
        if action in {"c", "continue"}:
            return "continue"
        if action in {"d", "dashboard"}:
            return "dashboard"
        if action in {"", "q", "quit", "exit"}:
            return "exit"


def _continue_mission(parent_run_dir: Path) -> int:
    from .mission import create_followup_run, staff_mission
    r = load_registry(); p = load_policies()
    _clear()
    parent = _load_json(parent_run_dir / "mission.json", {}) or {}
    print(_color("Continue Council mission", BOLD + CYAN))
    print(f"From {parent.get('run_id', parent_run_dir.name)}")
    print("Previous Council findings are included automatically.")
    try:
        followup = _multiline_prompt("Follow-up", terminator=".")
    except EOFError:
        return 0
    if not followup:
        return 0
    try:
        decision = route(followup, r, p, parent.get("data_class", "internal"))
    except ValueError as exc:
        print(str(exc))
        return 0
    preset = decision["preset"]
    print(f"Route: {_color(preset, MAGENTA)}  risk={decision.get('risk')} — {decision.get('reason')}")
    try:
        answer = input("Continue with this Council? [Y/n] ").strip().lower()
    except EOFError:
        answer = "n"
    if answer in {"n", "no"}:
        return 0
    child = create_followup_run(parent_run_dir, followup, preset, r, routing=decision)
    staff_mission(child, r, p)
    return run_live(child)


def _chair_summary(run_dir: Path) -> None:
    chair = _load_json(run_dir / "chair.json", {}) or {}
    result = chair.get("result") or {}
    if not result: return
    print(); print(_color("Chair decision", BOLD + CYAN)); print(_short(result.get("decision", ""), _term_width()))
    blockers = result.get("blockers") or []
    if blockers: print(_color(f"Blockers: {len(blockers)}", YELLOW))


def run_live(run_dir: Path, execute_writers: bool = False, mock: bool = False, allow_prompt: bool = True) -> int:
    if allow_prompt and not _staffing_review(run_dir):
        return 0
    proc = _spawn_worker(run_dir.name, execute_writers=execute_writers, mock=mock)
    code = watch_process(run_dir, proc)
    mission = _load_json(run_dir / "mission.json", {}) or {}
    if mission.get("status") == "paused":
        try:
            action = input("Council is paused. [r]esume or [q]uit › ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            action = "q"
        if action in {"r", "resume"}:
            return run_live(run_dir, execute_writers=execute_writers, mock=mock, allow_prompt=False)
        return code
    if code == 0 and mission.get("status") == "awaiting_approval" and allow_prompt and not execute_writers:
        print()
        try: answer = input(_color("Approve isolated writer worktree execution now? [y/N] ", YELLOW)).strip().lower()
        except EOFError: answer = ""
        if answer in {"y", "yes"}: return run_live(run_dir, execute_writers=True, mock=mock, allow_prompt=False)
    if code == 0 and mission.get("status") in {"complete", "blocked", "partial", "needs_human"}:
        while True:
            action = results_view(run_dir)
            if action == "continue":
                return _continue_mission(run_dir)
            if action == "dashboard":
                return watch_existing(run_dir)
            break
    elif code == 0:
        _chair_summary(run_dir)
    return code


def watch_existing(run_dir: Path, refresh: float = 0.35) -> int:
    tick = 0; selected = 0; inspector = True
    sys.stdout.write(HIDE_CURSOR); sys.stdout.flush()
    try:
        while True:
            open_results = False
            with _interactive_terminal():
                _clear()
                while True:
                    mission = _load_json(run_dir / "mission.json", {}) or {}
                    count = len(mission.get("tasks", [])) + 1
                    selected = max(0, min(selected, max(0, count - 1)))
                    _draw_frame(render_dashboard(run_dir, None, tick, selected, inspector))
                    key = _read_input()
                    if isinstance(key, MouseEvent):
                        action = _dashboard_mouse_action(key, count)
                        if action:
                            if action[0] == "up": selected = (selected - 1) % max(1, count)
                            elif action[0] == "down": selected = (selected + 1) % max(1, count)
                            elif action[0] == "select": selected, inspector = int(action[1]), True
                            elif action[0] == "toggle": selected, inspector = int(action[1]), not inspector
                        key = None
                    if key == "up": selected = (selected - 1) % max(1, count)
                    elif key == "down": selected = (selected + 1) % max(1, count)
                    elif key == "enter" and mission.get("status") in {"complete", "blocked", "partial", "needs_human", "failed", "interrupted"}:
                        open_results = True
                        break
                    elif key in {"i", "enter"}: inspector = not inspector
                    elif key in {"q", "esc"}: break
                    tick += 1; time.sleep(refresh)
            if not open_results:
                return 0
            sys.stdout.write(SHOW_CURSOR); sys.stdout.flush()
            action = results_view(run_dir)
            if action == "continue":
                return _continue_mission(run_dir)
            if action != "dashboard":
                return 0
    except KeyboardInterrupt: return 130
    finally:
        sys.stdout.write(SHOW_CURSOR); sys.stdout.flush()


def _recent_runs(limit: int = 5) -> list[Path]:
    paths = [p for p in runs_dir().iterdir() if p.is_dir() and (p / "mission.json").exists()]
    return sorted(paths, key=lambda p: p.stat().st_mtime, reverse=True)[:limit]


def _project_status() -> str:
    try:
        proc = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, text=True, capture_output=True, check=False)
        if proc.returncode != 0: return "not a git repository"
        return "dirty" if proc.stdout.strip() else "clean"
    except Exception: return "unknown"


def menu() -> int:
    r = load_registry(); p = load_policies()
    while True:
        _clear(); print(_color(f"COUNCIL OS {VERSION}", BOLD + CYAN)); print(_color("─" * _term_width(), GRAY))
        print(f"Project  {ROOT}"); print(f"Git      {_project_status()}"); print()
        print(_color("[1]", CYAN), "New mission")
        print(_color("[2]", CYAN), "Recent runs / inspector")
        print(_color("[3]", CYAN), "Roster")
        print(_color("[4]", CYAN), "Doctor")
        print(_color("[5]", CYAN), "Exposed gaps")
        print(_color("[q]", CYAN), "Quit"); print()
        choice = input("council › ").strip().lower()
        if choice in {"q", "quit", "exit"}: return 0
        if choice == "1":
            task = _multiline_prompt("Mission", terminator=".")
            if not task: continue
            try:
                decision = route(task, r, p)
            except ValueError as exc:
                input(f"{exc} Press Enter to return to Council…")
                continue
            preset = decision["preset"]
            print(f"Route: {_color(preset, MAGENTA)}  risk={decision.get('risk')}  — {decision.get('reason')}")
            answer = input("Run this council? [Y/n] ").strip().lower()
            if answer not in {"n", "no"}:
                from .mission import create_run, staff_mission
                rd = create_run(task, preset, decision.get("suggested_data_class") or p["data"]["default_class"], r, routing=decision)
                staff_mission(rd, r, p)
                run_live(rd); input("\nPress Enter to return to Council…")
        elif choice == "2":
            recent = _recent_runs()
            if not recent: input("No runs yet. Press Enter…"); continue
            print()
            for idx, rd in enumerate(recent, 1):
                m = _load_json(rd / "mission.json", {}) or {}
                print(f"[{idx}] {rd.name}  {m.get('status','?'):18}  {_short(m.get('task',''), 60)}")
            value = input("Run number to inspect (Enter to return) › ").strip()
            if value.isdigit() and 1 <= int(value) <= len(recent):
                rd = recent[int(value) - 1]
                m = _load_json(rd / "mission.json", {}) or {}
                if m.get("status") in {"complete", "blocked", "partial", "needs_human"} and (rd / "chair.json").exists():
                    action = results_view(rd)
                    if action == "continue":
                        _continue_mission(rd)
                    elif action == "dashboard":
                        watch_existing(rd)
                else:
                    watch_existing(rd)
        elif choice == "3":
            _clear()
            for name, cfg in r["roles"].items():
                pool = cfg.get("provider_pool") or []
                ident = provider_identity(pool[0], r, ROOT) if pool else {}
                print(f"{name:26} {cfg['mode']:8} {cfg['title']:<35} {identity_label(ident)}")
            input("\nPress Enter to return…")
        elif choice == "4":
            from .cli import doctor_text
            _clear(); print(doctor_text()); input("\nPress Enter to return…")
        elif choice == "5":
            from .cli import gaps_text
            _clear(); print(gaps_text()); input("\nPress Enter to return…")
