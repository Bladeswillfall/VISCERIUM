from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any


def append_activity(path: Path | None, kind: str, summary: str, **details: Any) -> None:
    if path is None:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(path.parent, 0o700)
    record = {"ts": time.time(), "kind": kind, "summary": summary, **details}
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")
    os.chmod(path, 0o600)


def load_activity(path: Path, limit: int | None = None) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    out: list[dict[str, Any]] = []
    try:
        with path.open("r", encoding="utf-8") as f:
            for line in f:
                try:
                    obj = json.loads(line)
                    if isinstance(obj, dict):
                        out.append(obj)
                except json.JSONDecodeError:
                    continue
    except OSError:
        return []
    return out[-limit:] if limit else out


def _status(item: dict[str, Any]) -> str:
    return str(item.get("status") or "").replace("_", " ")


def codex_event_to_activity(event: dict[str, Any]) -> tuple[str, str, dict[str, Any]] | None:
    """Convert Codex JSONL into safe operational telemetry.

    Deliberately excludes reasoning text. The inspector is for observable work,
    evidence and decisions, not hidden chain-of-thought.
    """
    typ = event.get("type")
    if typ == "thread.started":
        return "thread", "Codex thread started", {"thread_id": event.get("thread_id")}
    if typ == "turn.started":
        return "phase", "Turn started", {}
    if typ == "turn.completed":
        usage = event.get("usage") or {}
        return "usage", "Turn completed", {"usage": usage}
    if typ in {"turn.failed", "error"}:
        err = event.get("error") or {}
        msg = err.get("message") if isinstance(err, dict) else event.get("message")
        return "error", f"Provider error: {msg or 'unknown error'}", {}
    if typ not in {"item.started", "item.updated", "item.completed"}:
        return None

    item = event.get("item") or {}
    itype = item.get("type")
    phase = typ.split(".", 1)[1]

    if itype == "reasoning":
        # Do not expose or persist reasoning text.
        return None
    if itype == "command_execution":
        command = " ".join(str(item.get("command") or "").split())
        status = _status(item) or phase
        code = item.get("exit_code")
        suffix = f" (exit {code})" if code is not None and phase == "completed" else ""
        return "command", f"{status.title()}: {command[:180]}{suffix}", {
            "command": command, "status": status, "exit_code": code
        }
    if itype == "mcp_tool_call":
        server = item.get("server") or "mcp"
        tool = item.get("tool") or "tool"
        status = _status(item) or phase
        args = item.get("arguments")
        keys = sorted(args.keys()) if isinstance(args, dict) else []
        return "mcp", f"{server}.{tool} — {status}", {
            "server": server, "tool": tool, "status": status, "argument_keys": keys
        }
    if itype == "web_search":
        query = " ".join(str(item.get("query") or "").split())
        return "web", f"Web search: {query[:180]}", {"query": query}
    if itype == "file_change":
        changes = item.get("changes") or []
        paths = [str(x.get("path")) for x in changes if isinstance(x, dict) and x.get("path")]
        return "files", f"File changes: {', '.join(paths[:5]) or 'updated'}", {"paths": paths}
    if itype == "todo_list":
        todos = item.get("items") or []
        compact = [
            {"text": str(x.get("text") or ""), "completed": bool(x.get("completed"))}
            for x in todos if isinstance(x, dict)
        ]
        active = next((x["text"] for x in compact if not x["completed"]), "Plan complete")
        return "todo", f"Plan: {active[:180]}", {"items": compact}
    if itype == "error":
        msg = str(item.get("message") or "provider item error")
        return "error", msg[:200], {}
    if itype == "collab_tool_call":
        tool = item.get("tool") or "collaboration"
        return "collab", f"Collaboration: {tool}", {"tool": tool, "status": _status(item) or phase}
    if itype == "agent_message" and phase == "completed":
        # The full final structured message is stored in outputs/<task>.json after
        # validation. Do not duplicate it into the activity stream.
        return "message", "Specialist prepared its final structured memo", {}
    return None


def sanitize_codex_event(event: dict[str, Any]) -> dict[str, Any]:
    """Return a protocol-log-safe event with private reasoning removed."""
    out = json.loads(json.dumps(event))
    item = out.get("item")
    if isinstance(item, dict) and item.get("type") == "reasoning":
        item["text"] = "[private reasoning omitted]"
    return out
