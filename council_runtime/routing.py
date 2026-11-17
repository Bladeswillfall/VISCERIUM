from __future__ import annotations
import json, os, re, shlex, subprocess
from typing import Any
from .contracts import parse_json_object, validate
from .agents_sdk_router import AgentsSDKRouterError, route_task
from .laya import LayaError, recommend_preset

def design_research(task: str) -> bool:
    research = re.search(r"\b(research|references?|inspiration|examples?|shortlist|compare)\b", task, re.I)
    visual = re.search(r"\b(design|navigation|typography|motion|frontend|ui|ux|layout|branding)\b", task, re.I)
    read_only = re.search(r"\b(do not|don't|without|no)\s+(modify|modifying|edit|editing|implement|implementation|changes?)\b", task, re.I)
    implementation = re.search(r"(?:^|[.!?]\s*|\b(?:and|then)\s+)(?:please\s+)?(?:implement|build|redesign|fix|change|update|improve)\b", task, re.I)
    return bool(research and visual and (read_only or not implementation))

def heuristic(task: str) -> dict[str, Any]:
    t = task.lower()
    if design_research(task):
        preset, reason = "design_research", "Read-only design reference research, no writer stages."
    elif any(x in t for x in ["dependency review", "license audit", "sbom", "supply chain"]):
        preset, reason = "dependency_review", "Dependency-review language detected."
    elif any(x in t for x in ["duplication review", "duplicate code", "code duplication"]):
        preset, reason = "duplication_review", "Duplication-review language detected."
    elif any(x in t for x in ["article", "longform", "editorial", "beautiful article"]):
        preset, reason = "editorial", "Editorial/web-article work detected."
    elif any(x in t for x in ["frontend", "ui ", " ui", "dashboard", "landing page", "react", "css", "component", "design system"]):
        preset, reason = "frontend", "Browser/UI implementation detected."
    elif any(x in t for x in ["bug", "fix", "broken", "regression", "exception", "crash", "debug"]):
        preset, reason = "bug", "Debug/fix language detected."
    elif any(x in t for x in ["review", "audit", "code review", "pr review"]):
        preset, reason = "review", "Review/audit language detected."
    elif any(x in t for x in ["architecture", "architect", "design decision", "split service", "migration plan"]):
        preset, reason = "architecture", "Architecture/trade-off language detected."
    elif any(x in t for x in ["api", "backend", "database", "schema", "sql", "service"]):
        preset, reason = "backend", "Backend/data work detected."
    elif any(x in t for x in ["readme", "documentation", "docs ", "runbook", "adr"]):
        preset, reason = "docs", "Technical documentation work detected."
    else:
        preset, reason = "feature", "General feature workflow selected."
    risk = "high" if any(x in t for x in ["auth", "payment", "billing", "secret", "production", "delete", "migration"]) else "medium"
    return {"preset": preset, "reason": reason, "risk": risk, "suggested_data_class": "internal"}

def route(task: str, registry: dict[str, Any], policies: dict[str, Any], data_class: str = "internal") -> dict[str, Any]:
    if design_research(task):
        return {**heuristic(task), "source": "local_heuristic"}
    if data_class == "secret":
        fallback = heuristic(task)
        return {
            **fallback,
            "reason": "Secret-class routing is local deterministic classification before any provider egress.",
            "source": "local_heuristic",
        }
    env_name = policies["routing"]["external_router_env"]
    cmd = os.environ.get(env_name, "").strip()
    if cmd:
        payload = {
            "task": task,
            "presets": list(registry["presets"].keys()),
            "instruction": "Return only JSON: preset, reason, risk(low|medium|high), suggested_data_class."
        }
        try:
            proc = subprocess.run(
                shlex.split(cmd),
                input=json.dumps(payload),
                text=True, capture_output=True, check=False,
                timeout=float(policies["routing"].get("external_router_timeout_seconds", 10)),
            )
            if proc.returncode == 0:
                obj = parse_json_object(proc.stdout)
                validate(obj, "router")
                if obj["preset"] in registry["presets"]:
                    return {**obj, "source": "external"}
        except (subprocess.TimeoutExpired, ValueError):
            pass
    fallback = heuristic(task)
    try:
        return recommend_preset(task, registry, policies.get("laya", {}), fallback)
    except LayaError:
        pass
    sdk = policies["routing"].get("agents_sdk", {})
    if sdk.get("enabled"):
        try:
            return {**route_task(task, list(registry["presets"].keys()), sdk), "source": "agents_sdk"}
        except AgentsSDKRouterError:
            pass
    return {**fallback, "source": "heuristic"}
