from __future__ import annotations
import concurrent.futures, datetime as dt, fcntl, json, os, re, time
from contextlib import contextmanager
from pathlib import Path
from typing import Any
from .config import ROOT, runs_dir, schema_path
from .contracts import validate
from .providers import select_provider, build_prompt, invoke, ProviderError, redact_prompt_text, staffing_providers as _staffing_providers
from .model_info import provider_identity
from .telemetry import event
from .worktrees import (create as create_worktree, assert_unchanged, head,
                        capture, commit_delivery, save_manifest, prepare_site)
from .usage import run_usage
from .agents_sdk_router import AgentsSDKRouterError, staff_tasks
from .laya import LayaError, recommend_staffing
from .control import pending as pending_controls, resolve as resolve_control
from .capabilities import required_mcp_errors, evidence_summary, mcp_configured
from .routing import requested_mcps, standalone_html_request, validate_preset

STANDALONE_HTML_PATH = "Site/public/council-demo.html"

def _run_id() -> str:
    return dt.datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + os.urandom(2).hex()

def _save(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.chmod(path, 0o600)

def _load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


@contextmanager
def _run_lock(run_dir: Path):
    with (run_dir / "execution.lock").open("a") as lock:
        os.chmod(lock.name, 0o600)
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ProviderError("This Council run already has an active worker.") from None
        try:
            yield
        finally:
            fcntl.flock(lock, fcntl.LOCK_UN)

def build_mission(
    task: str, preset: str, data_class: str, registry: dict[str, Any],
    parent_run_id: str | None = None, prior_context: list[dict[str, Any]] | None = None,
    routing: dict[str, Any] | None = None,
) -> dict[str, Any]:
    validate_preset(task, preset, registry)
    tasks = []
    previous_ids: list[str] = []
    counter = 1
    for stage_idx, stage in enumerate(registry["presets"][preset]):
        current_ids = []
        for spec in stage:
            role_name = spec["role"]
            probe_mcps = sorted(set(requested_mcps(task, registry)) & set(registry["roles"][role_name].get("mcps", []))) if spec.get("probe_mcps") else []
            if spec.get("probe_mcps") and not probe_mcps:
                continue
            tid = f"T{counter:03d}"
            counter += 1
            mode = spec.get("mode", registry["roles"][role_name].get("mode", "advisor"))
            tasks.append({
                "id": tid,
                "stage": stage_idx,
                "role": role_name,
                "mode": mode,
                "depends_on": list(previous_ids),
                "status": "pending",
                "provider": None,
                "worktree": None,
                "branch": None,
                "error": None,
                **({"probe_mcps": probe_mcps} if spec.get("probe_mcps") else {}),
            })
            current_ids.append(tid)
        previous_ids = current_ids
    if not tasks:
        raise ValueError("No assigned MCPs match this capability check")
    return {
        "run_id": _run_id(),
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "task": task,
        "preset": preset,
        "routing": routing or {"source": "manual"},
        "data_class": data_class,
        "parent_run_id": parent_run_id,
        "prior_context": prior_context or [],
        "tasks": tasks,
        "status": "planned"
    }

def create_run(
    task: str, preset: str, data_class: str, registry: dict[str, Any],
    parent_run_id: str | None = None, prior_context: list[dict[str, Any]] | None = None,
    routing: dict[str, Any] | None = None,
) -> Path:
    mission = build_mission(task, preset, data_class, registry, parent_run_id, prior_context, routing)
    rd = runs_dir() / mission["run_id"]
    rd.mkdir(parents=True, exist_ok=False, mode=0o700)
    (rd / "outputs").mkdir(mode=0o700)
    (rd / "logs").mkdir(mode=0o700)
    _save(rd / "mission.json", mission)
    event(rd, "mission_created", preset=preset, data_class=data_class)
    return rd

def create_followup_run(
    parent_run_dir: Path, followup_task: str, preset: str, registry: dict[str, Any],
    routing: dict[str, Any] | None = None,
) -> Path:
    parent = _load(parent_run_dir / "mission.json")
    context: list[dict[str, Any]] = [{
        "kind": "prior_mission",
        "run_id": parent.get("run_id"),
        "mission": parent.get("task"),
        "status": parent.get("status"),
    }]
    chair_path = parent_run_dir / "chair.json"
    if chair_path.exists():
        chair = _load(chair_path)
        context.append({"kind": "prior_chair_decision", "result": chair.get("result") or {}})
    # Carry specialist conclusions/evidence, not their raw logs.
    for task in parent.get("tasks", []):
        op = parent_run_dir / "outputs" / f"{task['id']}.json"
        if op.exists():
            item = _load(op)
            context.append({
                "kind": "prior_specialist_result",
                "task_id": task.get("id"),
                "role": task.get("role"),
                "result": item.get("result") or {},
            })
    return create_run(
        followup_task, preset, parent.get("data_class", "internal"), registry,
        parent_run_id=parent.get("run_id"), prior_context=context, routing=routing
    )


def _dependency_outputs(
    run_dir: Path, task_obj: dict[str, Any], mission: dict[str, Any] | None = None
) -> list[dict[str, Any]]:
    out = []
    mission = mission or _load(run_dir / "mission.json")
    # A continuation carries only distilled prior Council outputs into the new run,
    # never the previous providers' hidden reasoning/transcript.
    if not task_obj["depends_on"]:
        out.extend(mission.get("prior_context") or [])
    for directive in mission.get("directives", []):
        targets = directive.get("target_roles", [])
        if task_obj.get("role") in targets:
            out.append({"kind": "user_directive", "message": directive.get("message", "")})
    for dep in task_obj["depends_on"]:
        p = run_dir / "outputs" / f"{dep}.json"
        if p.exists():
            item = _load(p)
            out.append({"task_id": dep, **item})
    return out

def _ready(task_obj: dict[str, Any], mission: dict[str, Any]) -> bool:
    by_id = {t["id"]: t for t in mission["tasks"]}
    return all(by_id[d]["status"] == "complete" for d in task_obj["depends_on"])

def _role_schema(mode: str) -> tuple[str, str]:
    if mode == "writer":
        return "work", "work_result.schema.json"
    return "specialist", "specialist_memo.schema.json"


def _checkout(mission: dict[str, Any]) -> Path:
    integration = mission.get("integration")
    if integration:
        cwd = Path(integration["worktree"])
        assert_unchanged(cwd, integration["head"], integration["branch"])
        return cwd
    if any(t["mode"] == "writer" and t["status"] == "complete" for t in mission["tasks"]):
        raise ProviderError("Legacy writer run has no verified integration checkout; start a new run.")
    return ROOT


def _handoff_prompt(prompt: str, mission: dict[str, Any], cwd: Path) -> str:
    integration = mission.get("integration")
    if not integration:
        return prompt
    # Keep checkout and artifact pointers outside the bounded shared-ledger text.
    manifests = [t["delivery"]["manifest"] for t in mission["tasks"] if t.get("delivery")]
    return (f"WORKING CHECKOUT: {cwd}\nINTEGRATION COMMIT: {integration['head']}\n"
            f"VERIFIED CHANGE MANIFESTS: {json.dumps(manifests)}\n"
            "Inspect this checkout and the local patches, not the main checkout. "
            "Writer validation is self-reported, not independent acceptance. "
            "Do not commit, change branches, or modify Git metadata.\n\n" + prompt)


def _next_task_id(tasks: list[dict[str, Any]]) -> str:
    values = [int(str(task.get("id", "T0"))[1:]) for task in tasks if str(task.get("id", "")).startswith("T") and str(task.get("id", ""))[1:].isdigit()]
    return f"T{max(values, default=0) + 1:03d}"


def add_specialist(
    run_dir: Path, role: str, registry: dict[str, Any], policies: dict[str, Any],
    stage: int = 0, depends_on: list[str] | None = None, requested_by: str = "user",
) -> dict[str, Any]:
    """Add one eligible specialist. The caller decides whether a Chair gate is needed."""
    mission = _load(run_dir / "mission.json")
    if role not in registry["roles"] or role in {"chair", "dispatcher"}:
        raise ValueError(f"'{role}' is not an eligible specialist role.")
    role_cfg = registry["roles"][role]
    mode = role_cfg.get("mode", "advisor")
    validate_preset(mission["task"], mission["preset"], registry,
                    [mission["tasks"] + [{"role": role, "mode": mode}]])
    providers = _staffing_providers(role_cfg, registry, mission["data_class"], require_write=(mode == "writer"))
    if not providers:
        raise ProviderError(f"No eligible provider for added role '{role}'.")
    task = {
        "id": _next_task_id(mission["tasks"]), "stage": stage, "role": role, "mode": mode,
        "depends_on": list(depends_on or []), "status": "pending", "provider": None,
        "worktree": None, "branch": None, "error": None, "requested_by": requested_by,
    }
    selected = providers[0]
    try:
        selected = recommend_staffing(
            f"{mission['task']}\nAdditional specialist request: {role}",
            [{"id": task["id"], "role": role, "mode": mode, "providers": [
                {"id": provider, "model": provider_identity(provider, registry, ROOT).get("model"),
                 "reasoning": provider_identity(provider, registry, ROOT).get("reasoning")}
                for provider in providers
            ]}],
            policies.get("laya", {}),
        )[task["id"]]
    except LayaError:
        pass
    task["staffing_provider"] = selected
    mission["tasks"].append(task)
    staffing = mission.setdefault("staffing", {"source": "role_pool", "assignments": {}})
    staffing.setdefault("assignments", {})[task["id"]] = selected
    _save(run_dir / "mission.json", mission)
    event(run_dir, "specialist_added", task_id=task["id"], role=role, provider=selected, requested_by=requested_by)
    return task


def remove_specialist(run_dir: Path, task_id: str) -> None:
    mission = _load(run_dir / "mission.json")
    task = next((item for item in mission["tasks"] if item["id"] == task_id), None)
    if not task or task.get("status") not in {"pending", "awaiting_approval"}:
        raise ValueError("Only a pending specialist can be removed.")
    mission["tasks"] = [item for item in mission["tasks"] if item["id"] != task_id]
    for item in mission["tasks"]:
        item["depends_on"] = [dependency for dependency in item.get("depends_on", []) if dependency != task_id]
    staffing = mission.get("staffing") or {}
    (staffing.get("assignments") or {}).pop(task_id, None)
    _save(run_dir / "mission.json", mission)
    event(run_dir, "specialist_removed", task_id=task_id, role=task.get("role"))


def set_specialist_provider(run_dir: Path, task_id: str, provider: str, registry: dict[str, Any]) -> None:
    mission = _load(run_dir / "mission.json")
    task = next((item for item in mission["tasks"] if item["id"] == task_id), None)
    if not task or task.get("status") not in {"pending", "awaiting_approval"}:
        raise ValueError("Only a pending specialist can be restaffed.")
    if task.get("probe_mcps"):
        raise ValueError("Native probe tasks do not use model staffing.")
    role_cfg = registry["roles"][task["role"]]
    allowed = _staffing_providers(role_cfg, registry, mission["data_class"], require_write=(task["mode"] == "writer"))
    if provider not in allowed:
        raise ValueError("Provider is not eligible for this specialist.")
    task["staffing_provider"] = provider
    mission.setdefault("staffing", {}).setdefault("assignments", {})[task_id] = provider
    _save(run_dir / "mission.json", mission)
    event(run_dir, "specialist_restaffed", task_id=task_id, provider=provider)


def staff_mission(run_dir: Path, registry: dict[str, Any], policies: dict[str, Any]) -> dict[str, Any]:
    """Persist a bounded per-task provider plan before Council begins work."""
    mission = _load(run_dir / "mission.json")
    if mission.get("staffing"):
        return mission
    if all(task.get("probe_mcps") for task in mission["tasks"]):
        mission["staffing"] = {"source": "native_probes", "reason": "Coordinator probes and deterministic synthesis use no model calls.", "assignments": {}}
        _save(run_dir / "mission.json", mission)
        return mission
    candidates: list[dict[str, Any]] = []
    fallback: dict[str, str] = {}
    for task_obj in mission["tasks"]:
        role_cfg = registry["roles"][task_obj["role"]]
        standard_providers = select_provider(
            role_cfg, registry, mission["data_class"], require_write=(task_obj["mode"] == "writer")
        )
        providers = _staffing_providers(
            role_cfg, registry, mission["data_class"], require_write=(task_obj["mode"] == "writer")
        )
        if not providers:
            continue
        fallback[task_obj["id"]] = (standard_providers or providers)[0]
        candidates.append({
            "id": task_obj["id"], "role": task_obj["role"], "mode": task_obj["mode"],
            "providers": [
                {"id": provider, "model": provider_identity(provider, registry, ROOT).get("model"),
                 "reasoning": provider_identity(provider, registry, ROOT).get("reasoning")}
                for provider in providers
            ],
        })
    chair_cfg = registry["roles"]["chair"]
    standard_chair = select_provider(chair_cfg, registry, mission["data_class"], require_write=False)
    chair_providers = _staffing_providers(chair_cfg, registry, mission["data_class"], require_write=False)
    if chair_providers:
        fallback["CHAIR"] = (standard_chair or chair_providers)[0]
        candidates.append({
            "id": "CHAIR", "role": "chair", "mode": "chair",
            "providers": [
                {"id": provider, "model": provider_identity(provider, registry, ROOT).get("model"),
                 "reasoning": provider_identity(provider, registry, ROOT).get("reasoning")}
                for provider in chair_providers
            ],
        })
    source = "role_pool"
    reason = "Laya and Agents SDK staffing are disabled by policy."
    selected = fallback
    staffing = policies.get("staffing", {})
    laya = policies.get("laya", {})
    laya_reason = None
    if laya.get("enabled") and candidates and mission["data_class"] != "secret":
        try:
            selected = recommend_staffing(mission["task"], candidates, laya)
            source = "laya"
            reason = None
        except LayaError as exc:
            reason = str(exc)
            laya_reason = reason
    if source == "role_pool" and staffing.get("enabled") and candidates and mission["data_class"] != "secret":
        try:
            selected = staff_tasks(mission["task"], candidates, staffing)
            source = "agents_sdk"
            reason = f"Laya fallback: {laya_reason}" if laya_reason else None
        except AgentsSDKRouterError as exc:
            reason = f"Laya fallback: {laya_reason}. Agents SDK fallback: {exc}" if laya_reason else str(exc)
    elif source == "role_pool" and mission["data_class"] == "secret":
        reason = "Secret-class missions use the local deterministic role pool."
    elif source == "role_pool" and not candidates:
        reason = "No eligible providers were available for Laya or Agents SDK staffing."
    mission["staffing"] = {"source": source, "reason": reason, "assignments": selected}
    for task_obj in mission["tasks"]:
        task_obj["staffing_provider"] = selected.get(task_obj["id"])
    _save(run_dir / "mission.json", mission)
    event(run_dir, "mission_staffed", source=source, assignments=selected)
    return mission


def _chair_control_decision(
    run_dir: Path, mission: dict[str, Any], control: dict[str, Any], registry: dict[str, Any],
    policies: dict[str, Any], mock_all: bool,
) -> dict[str, Any]:
    """Ask the Chair to approve or reject a mid-run specialist request."""
    role_cfg = registry["roles"]["chair"]
    available = [name for name in registry["roles"] if name not in {"chair", "dispatcher"}]
    completed = []
    for task in mission["tasks"]:
        output_path = run_dir / "outputs" / f"{task['id']}.json"
        if output_path.exists():
            output = _load(output_path)
            completed.append({"task_id": task["id"], "role": task["role"], "result": output.get("result") or {}})
    request_text = str(control.get("message") or control.get("role") or "")
    cwd = _checkout(mission)
    prompt = build_prompt(
        "chair", role_cfg, registry,
        "ORIGINAL MISSION\n" + mission["task"] + "\n\nCONTROL REQUEST\n" + request_text
        + "\n\nREQUESTED ROLE\n" + str(control.get("role") or "none specified")
        + "\n\nAVAILABLE SPECIALIST ROLES\n" + ", ".join(available),
        completed, "control", mission["data_class"],
    )
    prompt = _handoff_prompt(prompt, mission, cwd)
    providers = ["mock"] if mock_all else select_provider(role_cfg, registry, mission["data_class"], require_write=False)
    planned = (mission.get("staffing") or {}).get("assignments", {}).get("CHAIR")
    eligible = _staffing_providers(role_cfg, registry, mission["data_class"], require_write=False)
    if planned in eligible:
        providers = [planned] + [provider for provider in providers if provider != planned]
    if not providers:
        raise ProviderError("No enabled provider available for Chair control decision.")
    errors = []
    for provider in providers:
        try:
            result, _ = invoke(
                provider, "chair", role_cfg, registry, prompt, cwd,
                schema_path("chair_control.schema.json"), "control", policies["execution"]["timeout_seconds"],
                run_dir / "logs" / f"{control['id']}-chair.log", data_class=mission["data_class"],
            )
            _checkout(mission)
            if result.get("action") == "add" and result.get("role") in available:
                return result
            return {**result, "action": "ignore"}
        except Exception as exc:
            errors.append(str(exc))
    raise ProviderError("Chair control decision failed: " + " | ".join(errors))


def _apply_controls(
    run_dir: Path, mission: dict[str, Any], registry: dict[str, Any], policies: dict[str, Any],
    current_stage: int, mock_all: bool,
) -> tuple[dict[str, Any], bool]:
    """Apply user controls only after the active stage has finished."""
    pause = False
    for control in pending_controls(run_dir):
        kind = control.get("kind")
        control_id = str(control["id"])
        if kind == "pause":
            pause = True
            resolve_control(run_dir, control_id, "paused")
            continue
        if kind == "directive":
            from .routing import route
            decision = route(str(control.get("message", "")), registry, policies, mission["data_class"])
            preset_roles = {
                item["role"] for stage in registry["presets"][decision["preset"]] for item in stage
            }
            targets = sorted({
                task["role"] for task in mission["tasks"]
                if task.get("status") in {"pending", "awaiting_approval"} and task["role"] in preset_roles
            })
            mission.setdefault("directives", []).append({
                "id": control_id, "message": str(control.get("message", "")), "target_roles": targets,
                "routing": decision,
            })
            resolve_control(run_dir, control_id, "routed", target_roles=targets)
            event(run_dir, "directive_routed", control_id=control_id, target_roles=targets)
            continue
        if kind == "add_specialist":
            try:
                decision = _chair_control_decision(run_dir, mission, control, registry, policies, mock_all)
            except ProviderError as exc:
                resolve_control(run_dir, control_id, "rejected", reason=str(exc))
                event(run_dir, "specialist_request_rejected", control_id=control_id, reason=str(exc))
                continue
            if decision.get("action") == "add":
                completed_ids = [task["id"] for task in mission["tasks"] if task.get("status") == "complete"]
                try:
                    added = add_specialist(
                        run_dir, str(decision["role"]), registry, policies, stage=current_stage + 1,
                        depends_on=completed_ids, requested_by="chair",
                    )
                except (ValueError, ProviderError) as exc:
                    resolve_control(run_dir, control_id, "rejected", reason=str(exc))
                    event(run_dir, "specialist_request_rejected", control_id=control_id, reason=str(exc))
                    continue
                mission = _load(run_dir / "mission.json")
                resolve_control(run_dir, control_id, "approved", task_id=added["id"], role=added["role"])
            else:
                resolve_control(run_dir, control_id, "rejected", rationale=decision.get("rationale"))
            continue
        if kind == "scope_change":
            mission.setdefault("next_sprint", []).append({
                "id": control_id, "message": str(control.get("message", "")), "status": "queued",
            })
            resolve_control(run_dir, control_id, "queued_next_sprint")
            event(run_dir, "scope_change_queued", control_id=control_id)
    _save(run_dir / "mission.json", mission)
    return mission, pause

def _run_one(
    run_dir: Path, mission: dict[str, Any], task_obj: dict[str, Any],
    registry: dict[str, Any], policies: dict[str, Any],
    execute_writers: bool, force_provider: str | None = None
) -> dict[str, Any]:
    role_name = task_obj["role"]
    role_cfg = registry["roles"][role_name]
    mode = task_obj["mode"]
    standalone = standalone_html_request(mission["task"])
    if mode == "writer" and standalone:
        role_cfg = {**role_cfg, "write_scope": [STANDALONE_HTML_PATH]}
    contract_kind, schema_name = _role_schema(mode)

    if task_obj.get("probe_mcps"):
        from .probes import probe_role, specialist_result
        names = task_obj["probe_mcps"]
        if mode != "advisor" or not set(names) <= set(role_cfg.get("mcps", [])):
            raise ProviderError("Native probes require an advisory role and its assigned MCPs")
        start = time.monotonic()
        report = {"role": role_name, "provider": "native_probe", "skills": {},
                  "mcps": [{"name": mid, "configured": mcp_configured(registry["mcps"][mid]), "assigned": True,
                            "discovered": False, "invoked": False, "calls": [], "detail": "Not probed"} for mid in names],
                  "isolation": "unverified", "isolation_detail": "No runtime inventory", "required_failures": [],
                  "coverage": {"assigned": len(names), "configured": sum(mcp_configured(registry["mcps"][mid]) for mid in names), "discovered": 0, "invoked": 0}}
        if force_provider == "mock":
            report["error"] = "Simulated capability check. No MCP was invoked"
        elif mission["data_class"] in {"confidential", "secret", "customer_pii"}:
            report["error"] = "MCPs disabled by data policy"
        else:
            scoped_role = {**role_cfg, "mcps": names, "required_mcps": [mid for mid in role_cfg.get("required_mcps", []) if mid in names]}
            scoped = {**registry, "roles": {**registry["roles"], role_name: scoped_role}}
            report = probe_role(role_name, scoped, timeout=min(policies["execution"]["timeout_seconds"], 90), cwd=_checkout(mission))
        path = run_dir / f"{task_obj['id']}-capabilities.json"
        _save(path, report)
        result = specialist_result(report, str(path))
        validate(result, "specialist")
        return {"status": "complete", "provider": "native_probe", "result": result,
                "meta": {"duration_s": time.monotonic() - start, "identity": {"provider": "native_probe", "kind": "native_probe", "model": "none (native probe)"}}}

    if force_provider != "mock":
        errors = required_mcp_errors(role_cfg, registry, mission["data_class"])
        if errors:
            raise ProviderError(". ".join(errors))

    if mode == "writer" and not execute_writers:
        return {"status": "awaiting_approval"}

    cwd = _checkout(mission)
    integration = mission.get("integration")
    worktree = str(cwd) if integration else None
    branch = integration["branch"] if integration else None
    if mode == "writer" and not integration:
        raise ProviderError("Writer execution requires an isolated integration checkout.")

    providers = [force_provider] if force_provider else select_provider(
        role_cfg, registry, mission["data_class"], require_write=(mode == "writer")
    )
    planned = task_obj.get("staffing_provider")
    staffing_providers = _staffing_providers(role_cfg, registry, mission["data_class"], require_write=(mode == "writer"))
    if planned in staffing_providers:
        providers = [planned] + [provider for provider in providers if provider != planned]
    providers = [p for p in providers if p]
    if not providers:
        raise ProviderError(
            f"No enabled provider for role '{role_name}' permits data class "
            f"'{mission['data_class']}' and mode '{mode}'."
        )

    context = _dependency_outputs(run_dir, task_obj, mission)
    prompt = build_prompt(role_name, role_cfg, registry, mission["task"], context, contract_kind, mission["data_class"])
    prompt = _handoff_prompt(prompt, mission, cwd)
    if standalone:
        prompt += (f"\n\nSTANDALONE OUTPUT: {STANDALONE_HTML_PATH}\n"
                   "The requested demo is one new HTML file in the isolated checkout. "
                   "All existing source and downloaded reference files must remain unchanged. "
                   "Embed CSS and JavaScript in that file. Downstream QA must inspect it after delivery. "
                   "Do not merge or deploy it.")
    attempts = []
    timeout = policies["execution"]["timeout_seconds"]
    retries = policies["execution"]["retries_per_provider"]

    for pid in providers:
        for attempt in range(retries + 1):
            _checkout(mission)
            obj = meta = delivery = None
            try:
                identity = provider_identity(pid, registry, cwd)
                event(
                    run_dir, "task_provider_start", task_id=task_obj["id"], role=role_name,
                    provider=pid, model=identity.get("model"), reasoning=identity.get("reasoning"),
                    attempt=attempt + 1
                )
                provider_log = run_dir / "logs" / f"{task_obj['id']}-{pid}.log"
                activity_path = run_dir / "activity" / f"{task_obj['id']}.jsonl"
                protocol_path = run_dir / "logs" / f"{task_obj['id']}-{pid}.protocol.jsonl"
                obj, meta = invoke(
                    pid, role_name, role_cfg, registry, prompt, cwd,
                    schema_path(schema_name), contract_kind, timeout, provider_log,
                    activity_path=activity_path, protocol_path=protocol_path,
                    data_class=mission["data_class"],
                    capability_path=run_dir / f"{task_obj['id']}-capabilities.json",
                )
                if mode == "writer":
                    delivery = capture(cwd, integration["head"], role_cfg.get("write_scope", []),
                                       run_dir / "artifacts" / task_obj["id"], obj)
                    if standalone and any(item["status"] != "A" for item in delivery["files"]):
                        delivery["errors"].append("Standalone output must be a new file; existing files are read-only.")
                        save_manifest(delivery)
                    if delivery["errors"]:
                        raise ProviderError("; ".join(delivery["errors"]))
                    commit_delivery(cwd, delivery, task_obj["id"], branch)
                else:
                    _checkout(mission)
                event(
                    run_dir, "task_provider_complete", task_id=task_obj["id"], role=role_name,
                    provider=pid, model=identity.get("model"), reasoning=identity.get("reasoning"),
                    duration_s=meta["duration_s"]
                )
                return {
                    "status": "complete", "provider": pid, "result": obj,
                    "worktree": worktree,
                    "branch": branch,
                    "meta": meta, "delivery": delivery,
                }
            except Exception as exc:
                attempts.append(f"{pid} attempt {attempt + 1}: {exc}")
                event(run_dir, "task_provider_failed", task_id=task_obj["id"], role=role_name, provider=pid, error=str(exc))
                if mode == "writer":
                    # Never retry a writer over partial changes or discard its work.
                    if delivery is None:
                        try:
                            delivery = capture(cwd, integration["head"], role_cfg.get("write_scope", []),
                                               run_dir / "artifacts" / task_obj["id"], obj)
                        except Exception as capture_error:
                            attempts.append(f"Artifact capture failed: {capture_error}")
                    if delivery is not None and (obj is None or not delivery["errors"]):
                        delivery["errors"].append(f"Writer did not complete delivery: {exc}")
                        save_manifest(delivery)
                    return {"status": "failed", "error": " | ".join(attempts), "provider": pid,
                            "result": obj, "meta": meta, "worktree": worktree,
                            "branch": branch, "delivery": delivery}
    raise ProviderError(" | ".join(attempts))

def execute_run(
    run_dir: Path, registry: dict[str, Any], policies: dict[str, Any],
    execute_writers: bool = False, mock_all: bool = False
) -> dict[str, Any]:
    with _run_lock(run_dir):
        return _execute_run(run_dir, registry, policies, execute_writers, mock_all)


def _execute_run(
    run_dir: Path, registry: dict[str, Any], policies: dict[str, Any],
    execute_writers: bool = False, mock_all: bool = False
) -> dict[str, Any]:
    mission = _load(run_dir / "mission.json")
    try:
        validate_preset(mission["task"], mission["preset"], registry, [mission["tasks"]])
    except ValueError as exc:
        mission["status"] = "failed"
        mission["error"] = redact_prompt_text(str(exc))
        _save(run_dir / "mission.json", mission)
        event(run_dir, "mission_failed", error=mission["error"])
        raise
    if any(task["status"] == "failed" for task in mission["tasks"]):
        # Failed/partial edits are preserved for inspection, never replayed on resume.
        mission["status"] = "failed"
        _save(run_dir / "mission.json", mission)
        return mission
    if mission.get("status") == "paused":
        for task in mission["tasks"]:
            if task.get("status") == "interrupted":
                task["status"] = "pending"
                task["error"] = None
                event(run_dir, "task_requeued", task_id=task["id"], role=task["role"])
    mission["status"] = "running"
    mission.pop("error", None)
    _save(run_dir / "mission.json", mission)

    max_workers = policies["execution"]["max_parallel"]
    while True:
        mission = _load(run_dir / "mission.json")
        stages = sorted({task["stage"] for task in mission["tasks"] if task["status"] in ("pending", "awaiting_approval")})
        if not stages:
            break
        stage = stages[0]
        stage_tasks = [
            t for t in mission["tasks"]
            if t["stage"] == stage and t["status"] in ("pending", "awaiting_approval")
        ]
        ready = [t for t in stage_tasks if _ready(t, mission)]
        if not ready:
            # If this stage contains pending work whose deps are incomplete, stop.
            if stage_tasks:
                break
            continue

        # Hold writer stage if not approved; do not advance to downstream assurance.
        if any(t["mode"] == "writer" for t in ready) and not execute_writers:
            for t in ready:
                if t["mode"] == "writer":
                    t["status"] = "awaiting_approval"
            _save(run_dir / "mission.json", mission)
            event(run_dir, "writer_gate", stage=stage)
            break

        # One run checkout is the cumulative handoff. Serialize writers to avoid
        # patch conflicts and let each writer inspect preceding delivered changes.
        writers = [t for t in ready if t["mode"] == "writer"]
        if writers:
            ready = writers[:1]
            if not mission.get("integration"):
                try:
                    _checkout(mission)
                    path, branch = create_worktree(ROOT, ROOT / ".council" / "worktrees",
                                                   mission["run_id"], "integration", "workspace")
                    mission["integration"] = {"worktree": str(path), "branch": branch,
                                              "base": head(path), "head": head(path)}
                    _save(run_dir / "mission.json", mission)
                    if not mock_all and any(scope.startswith("Site/") for scope in
                            registry["roles"][ready[0]["role"]].get("write_scope", [])):
                        event(run_dir, "checkout_setup_start", task_id=ready[0]["id"])
                        prepare_site(path, run_dir / "logs" / "checkout-setup.log",
                                     policies["execution"]["timeout_seconds"])
                        event(run_dir, "checkout_setup_complete", task_id=ready[0]["id"])
                except Exception as exc:
                    ready[0]["status"] = "failed"
                    ready[0]["error"] = str(exc)
                    _save(run_dir / "mission.json", mission)
                    break

        results = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(max_workers, len(ready))) as pool:
            futures = {}
            for t in ready:
                t["status"] = "running"
                force = "mock" if mock_all else None
                futures[pool.submit(_run_one, run_dir, mission, t, registry, policies, execute_writers, force)] = t["id"]
            _save(run_dir / "mission.json", mission)

            for future in concurrent.futures.as_completed(futures):
                tid = futures[future]
                try:
                    results[tid] = future.result()
                except Exception as exc:
                    results[tid] = {"status": "failed", "error": str(exc)}

        mission = _load(run_dir / "mission.json")
        by_id = {t["id"]: t for t in mission["tasks"]}
        failed = False
        for tid, outcome in results.items():
            t = by_id[tid]
            for key in ("provider", "worktree", "branch", "delivery"):
                if outcome.get(key) is not None:
                    t[key] = outcome[key]
            if outcome.get("result") is not None or outcome.get("delivery"):
                _save(run_dir / "outputs" / f"{tid}.json", {
                    "role": t["role"], "mode": t["mode"], **outcome,
                })
            if outcome["status"] == "complete":
                t["status"] = "complete"
                if outcome.get("delivery"):
                    mission["integration"]["head"] = outcome["delivery"]["commit"]
            elif outcome["status"] == "awaiting_approval":
                t["status"] = "awaiting_approval"
            else:
                t["status"] = "failed"
                t["error"] = outcome.get("error")
                failed = True
        _save(run_dir / "mission.json", mission)
        if failed:
            break
        mission, pause = _apply_controls(run_dir, mission, registry, policies, stage, mock_all)
        if pause:
            mission["status"] = "paused"
            _save(run_dir / "mission.json", mission)
            event(run_dir, "mission_paused")
            return mission

    mission = _load(run_dir / "mission.json")
    statuses = {t["status"] for t in mission["tasks"]}
    if "failed" in statuses:
        mission["status"] = "failed"
    elif "awaiting_approval" in statuses or "pending" in statuses:
        mission["status"] = "awaiting_approval"
    elif statuses <= {"complete"}:
        mission["status"] = "specialists_complete"
    _save(run_dir / "mission.json", mission)
    return mission

def chair_synthesis(run_dir: Path, registry: dict[str, Any], policies: dict[str, Any], mock_all: bool = False) -> dict[str, Any] | None:
    with _run_lock(run_dir):
        return _chair_synthesis(run_dir, registry, policies, mock_all)


def _chair_synthesis(run_dir: Path, registry: dict[str, Any], policies: dict[str, Any], mock_all: bool = False) -> dict[str, Any] | None:
    mission = _load(run_dir / "mission.json")
    if mission["status"] != "specialists_complete":
        return None
    cwd = _checkout(mission)
    role_name = "chair"
    role_cfg = registry["roles"][role_name]
    outputs = []
    for t in mission["tasks"]:
        p = run_dir / "outputs" / f"{t['id']}.json"
        if p.exists():
            outputs.append({"task_id": t["id"], **_load(p)})
    outputs.extend({"kind": "user_directive", "message": directive.get("message", "")} for directive in mission.get("directives", []))
    if all(task.get("probe_mcps") for task in mission["tasks"]):
        results = [output["result"] for output in outputs if "result" in output]
        blockers = [result["recommendation"] for result in results if result["blocking"]]
        risks = [risk for result in results for risk in result["risks"]]
        obj = {"decision": "Native capability checks finished. See per-tool invocation and discovery evidence.",
               "rationale": "Connections were checked by the coordinator under the assigned role restrictions. No model reviewed its own sandbox or inferred global registration requirements.",
               "accepted_findings": [result["recommendation"] for result in results],
               "rejected_findings": [], "blockers": blockers,
               "next_actions": list(dict.fromkeys([action for result in results for action in result["next_actions"]] + risks)),
               "confidence": 100, "status": "needs_human" if blockers else "partial" if risks else "complete"}
        validate(obj, "chair")
        _save(run_dir / "chair.json", {"provider": "native_probe", "result": obj, "meta": {"identity": {"provider": "native_probe", "model": "none (native probe)"}}})
        mission["status"] = obj["status"]
        _save(run_dir / "mission.json", mission)
        event(run_dir, "chair_complete", provider="native_probe", status=obj["status"])
        return obj
    prompt = build_prompt(role_name, role_cfg, registry, mission["task"], outputs, "chair", mission["data_class"])
    prompt = _handoff_prompt(prompt, mission, cwd)
    providers = ["mock"] if mock_all else select_provider(role_cfg, registry, mission["data_class"], require_write=False)
    planned = (mission.get("staffing") or {}).get("assignments", {}).get("CHAIR")
    staffing_providers = _staffing_providers(role_cfg, registry, mission["data_class"], require_write=False)
    if planned in staffing_providers:
        providers = [planned] + [provider for provider in providers if provider != planned]
    if not providers:
        raise ProviderError("No enabled provider available for Chair.")
    errors = []
    for pid in providers:
        try:
            identity = provider_identity(pid, registry, cwd)
            event(
                run_dir, "chair_start", provider=pid, model=identity.get("model"),
                reasoning=identity.get("reasoning")
            )
            provider_log = run_dir / "logs" / f"CHAIR-{pid}.log"
            activity_path = run_dir / "activity" / "CHAIR.jsonl"
            protocol_path = run_dir / "logs" / f"CHAIR-{pid}.protocol.jsonl"
            obj, meta = invoke(
                pid, role_name, role_cfg, registry, prompt, cwd,
                schema_path("chair_decision.schema.json"), "chair",
                policies["execution"]["timeout_seconds"], provider_log,
                activity_path=activity_path, protocol_path=protocol_path,
                data_class=mission["data_class"], capability_path=run_dir / "CHAIR-capabilities.json",
            )
            _checkout(mission)
            _save(run_dir / "chair.json", {"provider": pid, "result": obj, "meta": meta})
            mission["status"] = obj["status"]
            _save(run_dir / "mission.json", mission)
            event(run_dir, "chair_complete", provider=pid, model=identity.get("model"), reasoning=identity.get("reasoning"), status=obj["status"])
            return obj
        except Exception as exc:
            errors.append(str(exc))
            event(run_dir, "chair_failed", provider=pid, error=str(exc))
    raise ProviderError("Chair failed: " + " | ".join(errors))

def render_report(run_dir: Path) -> str:
    mission = _load(run_dir / "mission.json")
    lines = [
        f"# Council report — {mission['run_id']}",
        "",
        f"**Mission:** {mission['task']}",
        f"**Preset:** `{mission['preset']}`",
        f"**Routing:** `{(mission.get('routing') or {}).get('source', 'unknown')}`",
        f"**Data class:** `{mission['data_class']}`",
        f"**Execution status:** `{mission['status']}` (completion does not certify acceptance)",
        "",
        "## Task ledger",
        "",
        "| Task | Role | Mode | Status | Model | Provider | Branch |",
        "|---|---|---|---|---|---|---|",
    ]
    routing_context = (mission.get("routing") or {}).get("routing_context")
    if mission.get("error"):
        lines[8:8] = [f"**Execution error:** {mission['error']}", ""]
    if routing_context:
        lines[8:8] = [f"**Routing evidence:** `{json.dumps(routing_context, ensure_ascii=False)}`", ""]
    for t in mission["tasks"]:
        op = run_dir / "outputs" / f"{t['id']}.json"
        output = _load(op) if op.exists() else {}
        ident = ((output.get("meta") or {}).get("identity") or {}) if isinstance(output, dict) else {}
        model = ident.get("model") or ""
        reasoning = ident.get("reasoning")
        if model and reasoning:
            model = f"{model} · {reasoning}"
        lines.append(
            f"| {t['id']} | {t['role']} | {t['mode']} | {t['status']} | "
            f"{model} | {t.get('provider') or ''} | {t.get('branch') or ''} |"
        )
    for t in mission["tasks"]:
        if t.get("error"):
            lines += ["", f"{t['id']} error: {t['error']}", ""]

    if mission.get("integration"):
        integration = mission["integration"]
        lines += ["", "## Edited checkout", "", f"Worktree: `{integration['worktree']}`",
                  f"Base: `{integration['base']}`", f"Delivered HEAD: `{integration['head']}`",
                  "", "Writers run sequentially here. Downstream QA and Chair inspect this cumulative tree.",
                  "Ignored outputs and main-checkout uncommitted files are not included. No automatic merge."]

    staffing = mission.get("staffing") or {}
    assignments = staffing.get("assignments") or {}
    if assignments:
        lines += ["", "## Staffing plan", "", f"Source: `{staffing.get('source', '?')}`", "", "| Task | Role | Selected provider |", "|---|---|---|"]
        if staffing.get("reason"):
            lines[-2:-2] = [f"Reason: {staffing['reason']}", ""]
        for task_obj in mission["tasks"]:
            lines.append(f"| {task_obj['id']} | {task_obj['role']} | {assignments.get(task_obj['id'], '—')} |")
        lines.append(f"| CHAIR | chair | {assignments.get('CHAIR', '—')} |")

    if mission.get("next_sprint"):
        lines += ["", "## Next sprint queue", ""]
        for ticket in mission["next_sprint"]:
            lines.append(f"- {ticket.get('message', '')}")

    usage_summary = run_usage(run_dir)
    if usage_summary.get("rows"):
        lines += ["", "## Usage", "", "| Unit | Model | Input | Cached | Output | Reasoning | API-equivalent* |", "|---|---|---:|---:|---:|---:|---:|"]
        for row in usage_summary["rows"]:
            u = row.get("usage") or {}
            cost = row.get("api_equivalent_cost_usd")
            cost_text = f"${cost:.4f}" if cost is not None else "—"
            lines.append(
                f"| {row.get('id')} {row.get('role')} | {row.get('model')} | "
                f"{int(u.get('input_tokens',0)):,} | {int(u.get('cached_input_tokens',0)):,} | "
                f"{int(u.get('output_tokens',0)):,} | {int(u.get('reasoning_output_tokens',0)):,} | {cost_text} |"
            )
        total = usage_summary.get("total") or {}
        total_cost = usage_summary.get("api_equivalent_cost_usd")
        total_cost_text = f"${total_cost:.4f}" if total_cost is not None else "—"
        lines.append(
            f"| **TOTAL** |  | **{int(total.get('input_tokens',0)):,}** | **{int(total.get('cached_input_tokens',0)):,}** | "
            f"**{int(total.get('output_tokens',0)):,}** | **{int(total.get('reasoning_output_tokens',0)):,}** | **{total_cost_text}** |"
        )
        lines += ["", "* API-equivalent is a reference estimate, not necessarily your actual Codex/ChatGPT charge.", ""]

    lines += ["", "## Specialist outputs", ""]
    for t in mission["tasks"]:
        probe_path = run_dir / f"{t['id']}-capabilities.json"
        if probe_path.exists():
            from .probes import probe_text
            lines += [f"### {t['id']} capability acceptance", "", "```text", probe_text(_load(probe_path)), "```", ""]
        p = run_dir / "outputs" / f"{t['id']}.json"
        if not p.exists():
            continue
        o = _load(p)
        r = o.get("result") or {}
        ident = ((o.get("meta") or {}).get("identity") or {})
        model = ident.get("model") or o.get("provider")
        effort = ident.get("reasoning")
        label = f"{model} · {effort}" if effort else str(model)
        lines += [f"### {t['id']} — {t['role']} ({label})", ""]
        if t["mode"] == "writer":
            lines.append(r.get("summary", ""))
            if o.get("branch"):
                lines.append(f"\nBranch: `{o['branch']}`")
            if o.get("worktree"):
                lines.append(f"\nWorktree: `{o['worktree']}`")
            delivery = o.get("delivery") or {}
            if delivery:
                lines += [f"\nChange manifest: `{delivery['manifest']}`",
                          f"\nBinary-capable patch: `{delivery['patch']}`",
                          f"\nPatch SHA-256: `{delivery['sha256']}`",
                          f"\nDelivery commit: `{delivery.get('commit', 'not delivered')}`"]
                lines += [f"- {item['status']} `{item['path']}`" for item in delivery["files"]]
                lines += [f"- Delivery error: {error}" for error in delivery["errors"]]
            lines += ["", "Validation (writer-reported, not independent acceptance):"]
            lines += [f"- {v.get('status')}: `{v.get('command')}`: {v.get('output_summary', '')}"
                      for v in (r.get("validation") or []) if isinstance(v, dict)]
        else:
            lines.append(r.get("recommendation", ""))
            lines.append("\n" + evidence_summary(r))
            if r.get("blocking"):
                lines.append("\n**BLOCKING finding**")
        lines.append("")

    cp = run_dir / "chair.json"
    chair_probe = run_dir / "CHAIR-capabilities.json"
    if chair_probe.exists():
        from .probes import probe_text
        lines += ["## Chair capability acceptance", "", "```text", probe_text(_load(chair_probe)), "```", ""]
    if cp.exists():
        c = _load(cp)
        r = c["result"]
        lines += [
            "## Chair decision", "",
            r["decision"], "",
            r["rationale"], "",
            "Review outcome: " + ("findings require action" if r.get("blockers") else "see decision and validation evidence"), "",
        ]
        if r["blockers"]:
            lines += ["### Blockers", ""] + [f"- {x}" for x in r["blockers"]] + [""]
        if r["next_actions"]:
            lines += ["### Next actions", ""] + [f"- {x}" for x in r["next_actions"]] + [""]

    if mission["status"] == "awaiting_approval":
        lines += [
            "## Human gate", "",
            "Writer execution is waiting for explicit approval.",
            "Resume with:",
            "",
            f"```bash\npython council.py resume {mission['run_id']} --execute-writers\n```",
            ""
        ]

    text = "\n".join(lines).rstrip() + "\n"
    (run_dir / "report.md").write_text(text, encoding="utf-8")
    return text
