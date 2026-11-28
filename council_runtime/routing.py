from __future__ import annotations

import json
import os
import re
import shlex
import subprocess
from typing import Any

from .contracts import parse_json_object, validate
from .agents_sdk_router import AgentsSDKRouterError, route_task
from .laya import LayaError, recommend_preset
from .capabilities import mcp_configured
from .providers import redact_prompt_text


_VISUAL = r"\b(design|navigation|typography|motion|frontend|ui|ux|layout|branding|browser|accessibility|responsive)\b"


def validate_task(task: str) -> None:
    if not task.strip():
        raise ValueError("Describe the task Council should carry out.")
    try:
        lexer = shlex.shlex(task, posix=True, punctuation_chars=True)
        lexer.whitespace_split = True
        words = list(lexer)
    except ValueError:
        return  # Natural-language briefs need not have balanced shell quotes.
    if words and words[0] == "cd" and (
        len(words) <= 2 or (len(words) == 3 and words[1] == "--")
    ):
        raise ValueError("A directory change is not a Council mission. Describe the task Council should carry out.")


def _normalise(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _mentions(text: str, phrase: str) -> bool:
    return f" {_normalise(phrase)} " in f" {_normalise(text)} "


def _implementation(task: str) -> bool:
    action = r"(?:implement|build|redesign|fix|change|update|improve|install|configure)\b"
    return standalone_html_request(task) or bool(re.search(
        r"(?:^|[.!?;,]\s*|\b(?:and|then)\s+)(?:please\s+)?"
        r"(?:" + action + r"|(?:use|apply)\b[^.!?;\n]*?\bto\s+" + action + r")", task, re.I))


def standalone_html_request(task: str) -> bool:
    output = False
    for sentence in re.split(r"(?<=[.!?])\s+|\n", task):
        match = re.search(r"\b(single|standalone|stand-alone|self-contained|separate)\s+(?:\.?html\s+file|html\s+demo)\b", sentence, re.I)
        if match and not re.search(r"\b(do not|don't|never|without|no)\b", sentence[:match.start()], re.I):
            output = True
    creation = re.search(r"(?:^|[.!?]\s*|,\s*|\b(?:and|then)\s+)(?:please\s+)?(?:create|produce|craft|write|build|generate)\b", task, re.I)
    return bool(output and creation)


def capability_check(task: str, registry: dict[str, Any] | None = None) -> bool:
    action = re.search(r"\b(verify|check|test|probe|confirm|validate|inspect)\b|\bcan\b.*\b(access|use|reach)\b", task, re.I)
    subject = re.search(r"\b(mcps?|tool(?:s|ing)?|capabilit(?:y|ies)|connections?)\b", task, re.I)
    architecture = re.search(r"\b(architecture|boundaries|trade.?offs?)\b", task, re.I)
    named = any(_mentions(task, mid) and mcp_configured(cfg) for mid, cfg in (registry or {}).get("mcps", {}).items())
    return bool(action and (subject or named) and not architecture and not _implementation(task))


def design_research(task: str) -> bool:
    research = re.search(r"\b(research|references?|inspiration|examples?|shortlist|compare)\b", task, re.I)
    return bool(research and re.search(_VISUAL, task, re.I) and not _implementation(task))


def read_only_request(task: str) -> bool:
    forbidden = re.search(r"\b(do not|don't|without|no)\s+(?:(?:make|any|source|website|application|code)\s+)*(modify|modifying|edit|editing|implement|implementation|changes?)\b", task, re.I)
    advisory = re.search(r"\b(review|audit|assess|evaluate|research|compare|verify|check|test|probe|inspect|recommend|propose)\b", task, re.I)
    planning = re.search(r"\b(architecture|boundaries|trade.?offs?|migration plan|design decision)\b", task, re.I)
    return bool((forbidden and not standalone_html_request(task)) or capability_check(task) or ((advisory or planning) and not _implementation(task)))


def requested_mcps(task: str, registry: dict[str, Any]) -> list[str]:
    tools = registry.get("mcps", {})
    named = {mid for mid in tools if _mentions(task, mid)}
    if named and (capability_check(task, registry) or design_research(task) or _implementation(task)):
        return sorted(named)
    if not capability_check(task, registry):
        return []
    visual = re.search(_VISUAL, task, re.I)
    roles = registry.get("roles", {}).values()
    assigned = {mid for role in roles
                if not visual or re.search(_VISUAL, role.get("purpose", "") + " " + " ".join(role.get("routing_keywords", [])), re.I)
                for mid in role.get("mcps", [])}
    return sorted(mid for mid in assigned if mcp_configured(tools.get(mid, {})))


def preset_errors(task: str, preset: str, registry: dict[str, Any], stages=None) -> list[str]:
    if preset not in registry["presets"]:
        return [f"Unknown preset: {preset}"]
    specs = [spec for stage in (registry["presets"][preset] if stages is None else stages) for spec in stage]
    roles = registry.get("roles", {})
    errors = []
    writers = any(spec.get("mode", roles.get(spec["role"], {}).get("mode", "advisor")) == "writer" for spec in specs)
    if read_only_request(task) and writers:
        errors.append("Read-only request cannot include writer stages")
    if standalone_html_request(task) and not writers:
        errors.append("Standalone HTML output requires a writer stage")
    elif _implementation(task) and not read_only_request(task) and not writers:
        errors.append("Implementation request requires a writer stage")
    native = bool(specs) and all(spec.get("probe_mcps") for spec in specs)
    if capability_check(task, registry) != native:
        if capability_check(task, registry):
            errors.append("Capability verification needs coordinator probe tasks")
        elif native:
            errors.append("Connection probes cannot perform this mission")
    assigned = {mid for spec in specs for mid in roles.get(spec["role"], {}).get("mcps", [])}
    missing = set(requested_mcps(task, registry)) - assigned
    if missing:
        errors.append("Missing authorised tool owners: " + ", ".join(sorted(missing)))
    return errors


def validate_preset(task: str, preset: str, registry: dict[str, Any], stages=None) -> None:
    validate_task(task)
    errors = preset_errors(task, preset, registry, stages)
    if errors:
        raise ValueError(f"Preset '{preset}' cannot cover this request: " + ". ".join(errors))


def candidate_descriptions(task: str, registry: dict[str, Any], primary: str) -> tuple[dict[str, str], list[str]]:
    descriptions, scores, matched = {}, {}, set()
    for name, stages in registry["presets"].items():
        if name == "design_research" and not design_research(task):
            continue
        if preset_errors(task, name, registry):
            continue
        rows, keywords = [], set()
        for stage in stages:
            for spec in stage:
                role = registry.get("roles", {}).get(spec["role"], {})
                hits = {word for word in role.get("routing_keywords", []) if _mentions(task, word)}
                keywords.update(hits)
                tools = [f"{mid} ({'configured, runtime unverified' if mcp_configured(registry.get('mcps', {}).get(mid, {})) else 'unavailable'})"
                         for mid in role.get("mcps", [])]
                mode = "native probe" if spec.get("probe_mcps") else spec.get("mode", role.get("mode", "advisor"))
                rows.append(f"{spec['role']} [{mode}]: {role.get('purpose', '')} Skills: {', '.join(role.get('core_skills', [])) or 'none'}. "
                            f"Assigned MCPs: {', '.join(tools) or 'none'}. Keywords: {', '.join(role.get('routing_keywords', [])) or 'none'}.")
        descriptions[name] = " ".join(rows) or "No specialist stages."
        scores[name] = len(keywords)
        matched.update(keywords)
    nominated = [name for name in descriptions if scores[name] or name == primary]
    for name in ("review", "architecture", "feature"):
        if len(nominated) >= 2:
            break
        if name in descriptions and name not in nominated:
            nominated.append(name)
    ordered = sorted(nominated or descriptions, key=lambda name: (name != primary, -scores[name], name))[:6]
    return {name: descriptions[name] for name in ordered}, sorted(matched)


def heuristic(task: str, registry: dict[str, Any] | None = None) -> dict[str, Any]:
    t = _normalise(task)
    if capability_check(task, registry):
        preset, reason = "capability_check", "Verify assigned MCPs through coordinator probes, no writer stages."
    elif standalone_html_request(task):
        preset, reason = "frontend", "Create a standalone HTML demo while preserving source files."
    elif design_research(task):
        preset, reason = "design_research", "Read-only design reference research, no writer stages."
    elif any(x in t for x in ["dependency review", "license audit", "sbom", "supply chain"]):
        preset, reason = "dependency_review", "Dependency-review language detected."
    elif any(x in t for x in ["duplication review", "duplicate code", "code duplication"]):
        preset, reason = "duplication_review", "Duplication-review language detected."
    elif not _implementation(task) and (re.search(r"\b(architecture|architect|boundaries)\b", t) or any(x in t for x in ["design decision", "split service", "migration plan"])):
        preset, reason = "architecture", "Architecture/trade-off language detected."
    elif read_only_request(task):
        preset = "ui_review" if re.search(_VISUAL, t) else "review"
        reason = "Advisory request, no implementation authorised."

    elif any(x in t for x in ["article", "longform", "editorial", "beautiful article"]):
        preset, reason = "editorial", "Editorial/web-article work detected."
    elif re.search(_VISUAL, t) or any(x in t for x in ["dashboard", "landing page", "react", "css", "component"]):
        preset, reason = "frontend", "Browser/UI implementation detected."
    elif any(x in t for x in ["bug", "fix", "broken", "regression", "exception", "crash", "debug"]):
        preset, reason = "bug", "Debug/fix language detected."
    elif re.search(r"\b(api|backend|database|schema|sql|service)\b", t):
        preset, reason = "backend", "Backend/data work detected."
    elif any(x in t for x in ["readme", "documentation", "docs", "runbook", "adr"]):
        preset, reason = "docs", "Technical documentation work detected."
    else:
        preset, reason = "feature", "General feature workflow selected."
    risk = "high" if re.search(r"\b(auth|payment|billing|secret|production|delete|migration)\b", t) else "medium"
    return {"preset": preset, "reason": reason, "risk": risk, "suggested_data_class": "internal"}


def route(task: str, registry: dict[str, Any], policies: dict[str, Any], data_class: str = "internal") -> dict[str, Any]:
    validate_task(task)
    fallback = heuristic(task, registry)
    candidates, keywords = candidate_descriptions(task, registry, fallback["preset"])
    if not candidates:
        raise ValueError("No existing Council workflow covers this request and its required tool owners")
    if fallback["preset"] not in candidates:
        fallback = {**fallback, "preset": next(iter(candidates)), "reason": "Selected an eligible workflow covering the request."}
    trace = {"intent": "capability_check" if capability_check(task, registry) else "advisory" if read_only_request(task) else "implementation",
             "required_mcps": requested_mcps(task, registry), "matched_keywords": keywords, "candidates": list(candidates), "rejected": []}
    def checked(decision):
        validate_preset(task, decision["preset"], registry)
        if decision["preset"] not in candidates:
            raise ValueError("Router selected outside the eligible candidate pool")
        return {**decision, "routing_context": trace}
    if data_class == "secret" or design_research(task) or len(candidates) == 1:
        return checked({**fallback, "source": "local_heuristic"})
    cmd = os.environ.get(policies["routing"]["external_router_env"], "").strip()
    if cmd:
        payload = {"task": task, "presets": list(candidates), "candidates": candidates,
                   "instruction": "Return only JSON: preset, reason, risk(low|medium|high), suggested_data_class."}
        try:
            proc = subprocess.run(shlex.split(cmd), input=json.dumps(payload), text=True, capture_output=True,
                                  check=False, timeout=float(policies["routing"].get("external_router_timeout_seconds", 10)))
            if proc.returncode == 0:
                obj = parse_json_object(proc.stdout)
                validate(obj, "router")
                return checked({**obj, "source": "external"})
        except (OSError, subprocess.TimeoutExpired, ValueError) as exc:
            trace["rejected"].append("External router: " + redact_prompt_text(str(exc))[:200])
    try:
        return checked(recommend_preset(task, candidates, policies.get("laya", {}), fallback))
    except (LayaError, ValueError) as exc:
        trace["rejected"].append("Laya: " + redact_prompt_text(str(exc))[:200])
    sdk = policies["routing"].get("agents_sdk", {})
    if sdk.get("enabled"):
        try:
            return checked({**route_task(task, candidates, sdk), "source": "agents_sdk"})
        except (AgentsSDKRouterError, ValueError) as exc:
            trace["rejected"].append("Agents SDK: " + redact_prompt_text(str(exc))[:200])
    return checked({**fallback, "source": "heuristic"})
