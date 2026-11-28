from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from .config import ROOT, registry as load_registry, policies as load_policies, runs_dir
from .routing import route
from .mission import create_run, create_followup_run, execute_run, chair_synthesis, render_report, staff_mission
from .providers import provider_available, ProviderError
from .model_info import provider_identity, identity_label
from .telemetry import feedback
from .worktrees import remove as remove_worktree, is_git_repo
from .usage import run_usage
from .benchmark import run_benchmark
from .laya import health as laya_health
from .capabilities import skill_status, mcp_configured


def _load_mission(run_id: str) -> tuple[Path, dict[str, Any]]:
    rd = runs_dir() / run_id
    p = rd / "mission.json"
    if not p.exists():
        raise SystemExit(f"Unknown run: {run_id}")
    return rd, json.loads(p.read_text(encoding="utf-8"))


def cmd_roster(args):
    r = load_registry()
    if args.role:
        cfg = r["roles"].get(args.role)
        if not cfg:
            raise SystemExit(f"Unknown role: {args.role}")
        print(json.dumps({args.role: cfg}, indent=2))
        return
    print("ROLES")
    for name, cfg in r["roles"].items():
        print(f"  {name:26} {cfg['house']:15} {cfg['mode']:8} {cfg['title']}")
    print("\nPROVIDERS")
    for name, cfg in r["providers"].items():
        state = "ready" if provider_available(cfg) else ("disabled" if not cfg.get("enabled") else "missing")
        print(f"  {name:26} {state:9} {cfg['kind']}")
    print("\nPRESETS")
    for name, stages in r["presets"].items():
        print(f"  {name:26} " + " -> ".join("+".join(x["role"] for x in s) for s in stages))


def cmd_route(args):
    r, p = load_registry(), load_policies()
    decision = route(args.task, r, p, args.data_class)
    print(json.dumps(decision, indent=2))
    print("\nStages:")
    for i, stage in enumerate(r["presets"][decision["preset"]]):
        print(f"  {i}: " + ", ".join(x["role"] for x in stage))


def _skill_detected(skill_id: str, cfg: dict[str, Any]) -> bool:
    return skill_status(skill_id, cfg)["status"] != "unavailable"


def doctor_text() -> str:
    r, p = load_registry(), load_policies()
    lines = [
        f"Council root: {ROOT}",
        f"Python: {sys.version.split()[0]}",
        f"Git repo: {'yes' if is_git_repo(ROOT) else 'NO (writers cannot run)'}",
    ]
    if is_git_repo(ROOT):
        status = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, text=True, capture_output=True).stdout.strip()
        lines.append(f"Working tree: {'dirty (worktrees start from committed HEAD)' if status else 'clean'}")

    lines += ["", "Providers:"]
    for pid, cfg in r["providers"].items():
        if pid == "mock":
            continue
        avail = provider_available(cfg)
        ident = provider_identity(pid, r, ROOT)
        lines.append(
            f"  [{'binary present, auth unverified' if avail else 'disabled or missing'}] {pid}: {identity_label(ident)} "
            f"kind={cfg['kind']} enabled={cfg.get('enabled')} binary={cfg.get('binary')}"
        )

    lines += ["", "Skills:"]
    for sid, cfg in r["skills"].items():
        state = skill_status(sid, cfg)
        lines.append(f"  [{state['status']}] {sid}: {state['detail']}" + (f" ({state['path']})" if state['path'] else ""))

    lines += ["", "MCPs:"]
    for mid, cfg in r["mcps"].items():
        assigned = [name for name, role in r["roles"].items() if mid in role.get("mcps", [])]
        if mcp_configured(cfg):
            lines.append(f"  [configured, unverified] {mid}: tools={','.join(cfg.get('tools', []))}")
        else:
            lines.append(f"  [unavailable] {mid}: no concrete server configured")
        lines.append(f"    Assigned: {', '.join(assigned) or 'none'}")
    sdk = p["routing"].get("agents_sdk", {})
    staffing = p.get("staffing", {})
    if sdk.get("enabled") or staffing.get("enabled"):
        try:
            import agents  # noqa: F401
            installed = "OK"
        except ImportError:
            installed = "--"
        lines += ["", "Agents SDK:"]
        if sdk.get("enabled"):
            lines.append(f"  [{installed}] router={sdk.get('router_model')} escalation={sdk.get('escalation_model')}")
        if staffing.get("enabled"):
            lines.append(f"  [{installed}] staffing={staffing.get('model')} escalation={staffing.get('escalation_model')}")
        lines.append(f"  [{'OK' if os.environ.get('OPENAI_API_KEY') else '--'}] OPENAI_API_KEY configured")
    laya = p.get("laya", {})
    if laya.get("enabled"):
        ready, detail = laya_health(laya)
        lines += ["", "Laya:", f"  [{'OK' if ready else '--'}] bounded routing/staffing at {laya.get('url')} ({detail})"]
    return "\n".join(lines)


def cmd_doctor(args):
    if args.probe:
        if not args.role:
            raise SystemExit("--probe requires --role so the actual role assignment is checked")
        from .probes import probe_role, probe_text
        try:
            report = probe_role(args.role, load_registry(), args.provider, args.timeout)
        except (ProviderError, ValueError) as exc:
            raise SystemExit(str(exc)) from None
        print(json.dumps(report, indent=2) if args.json else probe_text(report))
        configured_failures = any(row["configured"] and not row["invoked"] for row in report["mcps"])
        return 1 if report.get("error") or report["required_failures"] or report["isolation"] != "pass" or configured_failures else 0
    if args.role or args.provider or args.json:
        raise SystemExit("--role, --provider and --json require --probe")
    print(doctor_text())


def _gap_rows():
    r, p = load_registry(), load_policies()
    rows = [
        ("SOFT_SKILL_ISOLATION", "Per-role skill lists are enforced by prompt/role contract; locally installed skills may still be visible to a provider."),
        ("SOFT_MCP_ISOLATION", "Codex inventories ambient MCP servers and disables unassigned names and apps. Plugin or concurrent configuration changes still require a runtime probe. Use a dedicated profile/container for hard isolation."),
        ("NO_AUTO_MERGE", "Writer branches are never auto-merged. This is deliberate; inspect and merge yourself."),
        ("SOFT_WRITE_SCOPE", "Council checks actual Git changes before delivery, not filesystem access at write time. Ignored files and writes outside the checkout are not captured. Use a managed sandbox/container for hard isolation."),
        ("WRITER_VALIDATION_REPORTED", "Writer delivery requires reported passing validation; Council does not execute arbitrary reported commands. Independent QA and Chair acceptance remain necessary."),
        ("PROMPT_REDACTION_LIMIT", "Council redacts common credential forms before provider prompts, but cannot prove arbitrary sensitive text is safe. Classify sensitive missions correctly."),
        ("PARTIAL_COST_TELEMETRY", "Codex token telemetry is captured; cross-vendor usage/cost normalisation is still incomplete. API-equivalent estimates are reference values, not invoices."),
        ("LOCAL_FS_LEDGER", "Mission state is local JSON/JSONL, not a transactional/distributed queue."),
        ("PROVIDER_WRITE_VARIANCE", "Only adapters explicitly marked supports_write can be used as writers; Claude is advisory-only in the shipped config."),
    ]
    laya = p.get("laya", {})
    ready, detail = laya_health(laya)
    if not ready:
        rows.append(("LAYA_UNAVAILABLE", f"Bounded Laya routing/staffing is unavailable ({detail}). Council safely falls back to the Agents SDK or deterministic role pools."))
    if (p["routing"].get("agents_sdk", {}).get("enabled") or p.get("staffing", {}).get("enabled")) and not os.environ.get("OPENAI_API_KEY"):
        rows.append(("AGENTS_SDK_KEY_MISSING", "Agents SDK routing and staffing are enabled but OPENAI_API_KEY is unset; Council falls back to its configured role pools."))
    for mid, cfg in r["mcps"].items():
        if cfg["kind"] == "placeholder":
            rows.append((f"MCP_{mid.upper()}_UNMAPPED", cfg.get("notes") or f"{mid} is a logical capability and has no concrete server configured."))
    return rows


def gaps_text() -> str:
    lines = ["# Exposed gaps / enforcement limits", ""]
    lines += [f"- **{code}** — {desc}" for code, desc in _gap_rows()]
    return "\n".join(lines)


def cmd_gaps(args):
    print(gaps_text())


def cmd_install_skill(args):
    r = load_registry()
    cfg = r["skills"].get(args.skill)
    if not cfg:
        raise SystemExit(f"Unknown skill: {args.skill}")
    cmd = cfg.get("install")
    if not cmd:
        raise SystemExit(f"Skill '{args.skill}' has no automated install command. Configure it manually.")
    print("Command:", " ".join(cmd))
    if not args.yes:
        print("Not executed. Re-run with --yes.")
        return
    raise SystemExit(subprocess.run(cmd, cwd=ROOT).returncode)


def cmd_setup_mcp(args):
    r = load_registry()
    cfg = r["mcps"].get(args.mcp)
    if not cfg:
        raise SystemExit(f"Unknown MCP: {args.mcp}")
    cmd = cfg.get("setup", {}).get(args.host)
    if not cmd:
        raise SystemExit(f"No automated {args.host} setup for MCP '{args.mcp}'.")
    print("Command:", " ".join(cmd))
    if not args.yes:
        print("Not executed. Re-run with --yes.")
        return
    raise SystemExit(subprocess.run(cmd, cwd=ROOT).returncode)


def _preset(args, task):
    if args.preset == "auto":
        return route(task, load_registry(), load_policies(), args.data_class)
    return {"preset": args.preset, "source": "manual"}


def cmd_plan(args):
    r, p = load_registry(), load_policies()
    decision = _preset(args, args.task)
    rd = create_run(args.task, decision["preset"], args.data_class, r, routing=decision)
    staff_mission(rd, r, p)
    print(render_report(rd))
    print(f"Run created: {rd.name}")


def _run_plain(rd: Path, execute_writers: bool, mock: bool) -> int:
    r, p = load_registry(), load_policies()
    execute_run(rd, r, p, execute_writers=execute_writers, mock_all=mock)
    chair_synthesis(rd, r, p, mock_all=mock)
    print(render_report(rd))
    return 0


def cmd_run(args):
    r, p = load_registry(), load_policies()
    decision = _preset(args, args.task)
    rd = create_run(args.task, decision["preset"], args.data_class, r, routing=decision)
    staff_mission(rd, r, p)
    if args.plain or not sys.stdout.isatty():
        return _run_plain(rd, args.execute_writers, args.mock)
    from .tui import run_live
    return run_live(rd, execute_writers=args.execute_writers, mock=args.mock)


def cmd_resume(args):
    rd, _ = _load_mission(args.run_id)
    if args.plain or not sys.stdout.isatty():
        return _run_plain(rd, args.execute_writers, args.mock)
    from .tui import run_live
    return run_live(rd, execute_writers=args.execute_writers, mock=args.mock)


def cmd_watch(args):
    rd, _ = _load_mission(args.run_id)
    from .tui import watch_existing
    return watch_existing(rd)


def cmd_report(args):
    rd, _ = _load_mission(args.run_id)
    print(render_report(rd))


def cmd_runs(args):
    rows = []
    for rd in runs_dir().iterdir():
        p = rd / "mission.json"
        if not p.exists():
            continue
        try:
            m = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
        rows.append((rd.stat().st_mtime, rd.name, m.get("status", "?"), m.get("preset", "?"), m.get("task", "")))
    for _, rid, status, preset, task in sorted(rows, reverse=True)[: args.limit]:
        print(f"{rid}  {status:18} {preset:14} {task}")


def cmd_usage(args):
    rd, _ = _load_mission(args.run_id)
    summary = run_usage(rd)
    print(f"Usage for {args.run_id}")
    for row in summary.get("rows", []):
        u = row.get("usage") or {}
        cost = row.get("api_equivalent_cost_usd")
        cost_text = f"${cost:.4f}" if cost is not None else "—"
        print(
            f"{row.get('id'):8} {str(row.get('role')).replace('_',' '):26.26} {str(row.get('model')):24.24} "
            f"input={int(u.get('input_tokens',0)):,} cached={int(u.get('cached_input_tokens',0)):,} "
            f"output={int(u.get('output_tokens',0)):,} reasoning={int(u.get('reasoning_output_tokens',0)):,} api-eq={cost_text}"
        )
    total = summary.get("total") or {}
    cost = summary.get("api_equivalent_cost_usd")
    print(
        f"TOTAL input={int(total.get('input_tokens',0)):,} cached={int(total.get('cached_input_tokens',0)):,} "
        f"output={int(total.get('output_tokens',0)):,} reasoning={int(total.get('reasoning_output_tokens',0)):,} api-eq=" + (f"${cost:.4f}" if cost is not None else "—")
    )
    print("API-equivalent is a reference estimate, not necessarily an actual Codex/ChatGPT charge.")


def cmd_continue(args):
    rd, parent = _load_mission(args.run_id)
    r, p = load_registry(), load_policies()
    preset = args.preset
    if preset == "auto":
        decision = route(args.task, r, p, parent.get("data_class", "internal"))
    else:
        decision = {"preset": preset, "source": "manual"}
    child = create_followup_run(rd, args.task, decision["preset"], r, routing=decision)
    staff_mission(child, r, p)
    if args.plain or not sys.stdout.isatty():
        return _run_plain(child, args.execute_writers, args.mock)
    from .tui import run_live
    return run_live(child, execute_writers=args.execute_writers, mock=args.mock)


def cmd_score(args):
    if not 1 <= args.quality <= 5:
        raise SystemExit("--quality must be 1..5")
    _load_mission(args.run_id)
    feedback(args.run_id, args.role, args.quality, args.notes or "")
    print("Feedback recorded.")


def cmd_cleanup(args):
    rd, mission = _load_mission(args.run_id)
    paths = [Path(t["worktree"]) for t in mission["tasks"] if t.get("worktree")]
    if mission.get("integration"):
        paths.append(Path(mission["integration"]["worktree"]))
    paths = list(dict.fromkeys(paths))
    if not paths:
        print("No worktrees recorded.")
        return
    if not args.yes:
        for p in paths:
            print(p)
        print("Not removed. Re-run with --yes (and optionally --force).")
        return
    for p in paths:
        if p.exists():
            remove_worktree(ROOT, p, force=args.force)
            print("Removed", p)


def cmd_self_test(args):
    r, p = load_registry(), load_policies()
    rd = create_run("Decide whether to split a hypothetical service.", "architecture", "internal", r)
    execute_run(rd, r, p, execute_writers=False, mock_all=True)
    chair_synthesis(rd, r, p, mock_all=True)
    mission = json.loads((rd / "mission.json").read_text())
    if mission["status"] != "complete":
        raise SystemExit("Self-test failed.")
    print(render_report(rd))
    print("SELF-TEST: PASS")


def cmd_tui(args):
    from .tui import menu
    return menu()


def cmd_benchmark(args):
    result = run_benchmark(load_registry(), args.provider, Path(args.corpus), args.timeout, args.baseline)
    print(json.dumps(result, indent=2))


def build_parser():
    p = argparse.ArgumentParser(prog="council", description="Provider-neutral local multi-agent engineering Council")
    sub = p.add_subparsers(dest="command", required=True)

    s = sub.add_parser("tui", help="Open the interactive Council terminal UI"); s.set_defaults(func=cmd_tui)
    s = sub.add_parser("roster"); s.add_argument("role", nargs="?"); s.set_defaults(func=cmd_roster)
    s = sub.add_parser("doctor")
    s.add_argument("--role", choices=list(load_registry()["roles"]))
    s.add_argument("--probe", action="store_true", help="Exercise configured read-only MCP probes using this role's Codex runtime")
    s.add_argument("--provider", help="Eligible Codex provider; defaults to the role's first eligible provider")
    s.add_argument("--timeout", type=int, default=45)
    s.add_argument("--json", action="store_true")
    s.set_defaults(func=cmd_doctor)
    s = sub.add_parser("gaps"); s.set_defaults(func=cmd_gaps)
    s = sub.add_parser("route"); s.add_argument("task"); s.add_argument("--data-class", default=load_policies()["data"]["default_class"], choices=load_policies()["data"]["classes"]); s.set_defaults(func=cmd_route)
    s = sub.add_parser("runs"); s.add_argument("--limit", type=int, default=10); s.set_defaults(func=cmd_runs)
    s = sub.add_parser("watch"); s.add_argument("run_id"); s.set_defaults(func=cmd_watch)
    s = sub.add_parser("benchmark", help="Benchmark a local advisory provider against Council's fixed corpus")
    s.add_argument("--provider", required=True)
    s.add_argument("--baseline", help="Optional eligible provider to compare, such as codex_fast")
    s.add_argument("--corpus", default=str(ROOT / ".council" / "benchmarks" / "local-advisory.json"))
    s.add_argument("--timeout", type=int, default=120)
    s.set_defaults(func=cmd_benchmark)

    s = sub.add_parser("install-skill"); s.add_argument("skill"); s.add_argument("--yes", action="store_true"); s.set_defaults(func=cmd_install_skill)
    s = sub.add_parser("setup-mcp"); s.add_argument("mcp"); s.add_argument("--host", choices=["codex", "claude"], default="codex"); s.add_argument("--yes", action="store_true"); s.set_defaults(func=cmd_setup_mcp)

    def mission_args(s):
        s.add_argument("task")
        s.add_argument("--preset", default="auto", choices=["auto"] + list(load_registry()["presets"].keys()))
        s.add_argument("--data-class", default=load_policies()["data"]["default_class"], choices=load_policies()["data"]["classes"])

    s = sub.add_parser("plan"); mission_args(s); s.set_defaults(func=cmd_plan)
    s = sub.add_parser("run", help="Run a mission with a live terminal dashboard")
    mission_args(s); s.add_argument("--execute-writers", action="store_true"); s.add_argument("--mock", action="store_true"); s.add_argument("--plain", action="store_true"); s.set_defaults(func=cmd_run)
    s = sub.add_parser("resume")
    s.add_argument("run_id"); s.add_argument("--execute-writers", action="store_true"); s.add_argument("--mock", action="store_true"); s.add_argument("--plain", action="store_true"); s.set_defaults(func=cmd_resume)
    s = sub.add_parser("report"); s.add_argument("run_id"); s.set_defaults(func=cmd_report)
    s = sub.add_parser("usage", help="Show per-specialist token usage and API-equivalent estimate"); s.add_argument("run_id"); s.set_defaults(func=cmd_usage)
    s = sub.add_parser("continue", help="Continue a completed mission with its prior Council conclusions as context")
    s.add_argument("run_id"); mission_args(s); s.add_argument("--execute-writers", action="store_true"); s.add_argument("--mock", action="store_true"); s.add_argument("--plain", action="store_true"); s.set_defaults(func=cmd_continue)
    s = sub.add_parser("score"); s.add_argument("run_id"); s.add_argument("--role", required=True); s.add_argument("--quality", type=int, required=True); s.add_argument("--notes"); s.set_defaults(func=cmd_score)
    s = sub.add_parser("cleanup"); s.add_argument("run_id"); s.add_argument("--yes", action="store_true"); s.add_argument("--force", action="store_true"); s.set_defaults(func=cmd_cleanup)
    s = sub.add_parser("self-test"); s.set_defaults(func=cmd_self_test)
    return p


def main():
    # Bare `council` opens the terminal app, matching tools like codex.
    if len(sys.argv) == 1:
        from .tui import menu
        return menu()
    args = build_parser().parse_args()
    try:
        return args.func(args)
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
