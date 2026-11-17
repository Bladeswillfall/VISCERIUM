"""Resolve declared capabilities without confusing configuration with execution."""
from __future__ import annotations

import hashlib
import re
import shutil
from pathlib import Path
from typing import Any

from .config import ROOT


def skill_path(skill_id: str, cfg: dict[str, Any]) -> Path | None:
    candidates = []
    if cfg.get("path"):
        candidates.append(ROOT / cfg["path"])
    names = cfg.get("detect_names", [skill_id, skill_id.replace("_", "-")])
    for base in (ROOT / ".council/skills", ROOT / ".codex/skills", ROOT / ".agents/skills",
                 Path.home() / ".codex/skills", Path.home() / ".agents/skills", Path.home() / ".skills"):
        candidates.extend(base / name for name in names)
    if cfg.get("kind") in {"external_local", "external_skill"}:
        cache = Path.home() / ".codex/plugins/cache"
        for name in names:
            candidates.extend(sorted(cache.glob(f"**/skills/{name}/SKILL.md"), reverse=True))
    for candidate in candidates:
        path = candidate if candidate.name == "SKILL.md" else candidate / "SKILL.md"
        try:
            if path.is_file() and path.read_text(encoding="utf-8").strip():
                return path.resolve()
        except (OSError, UnicodeError):
            continue
    return None


def skill_status(skill_id: str, cfg: dict[str, Any]) -> dict[str, Any]:
    binaries = list(dict.fromkeys([*cfg.get("required_binaries", []), *([cfg["binary"]] if cfg.get("binary") else [])]))
    missing = [binary for binary in binaries if not isinstance(binary, str) or not shutil.which(binary)]
    path = skill_path(skill_id, cfg)
    if missing:
        return {"status": "unavailable", "path": str(path) if path else None, "detail": "Missing binaries: " + ", ".join(map(str, missing))}
    if cfg.get("kind") == "logical":
        return {"status": "logical", "path": None, "detail": "Role expertise; no installed instructions"}
    if path:
        return {"status": "installed", "path": str(path), "detail": "Readable SKILL.md; use not yet verified"}
    if cfg.get("kind") == "external_command" and binaries:
        return {"status": "binary", "path": None, "detail": "Command installed; execution not yet verified"}
    return {"status": "unavailable", "path": None, "detail": "No readable SKILL.md found"}


def mcp_configured(cfg: dict[str, Any]) -> bool:
    if cfg.get("kind") == "http":
        return isinstance(cfg.get("url"), str) and bool(cfg["url"])
    if cfg.get("kind") == "stdio":
        return (isinstance(cfg.get("command"), str) and bool(cfg["command"])
                and isinstance(cfg.get("args", []), list)
                and all(isinstance(arg, str) for arg in cfg.get("args", []))
                and isinstance(cfg.get("env", {}), dict)
                and all(isinstance(k, str) and isinstance(v, str) for k, v in cfg.get("env", {}).items())
                and isinstance(cfg.get("cwd", "."), str))
    return False


def required_mcp_errors(role: dict[str, Any], registry: dict[str, Any], data_class: str) -> list[str]:
    errors = []
    for mid in role.get("required_mcps", []):
        if mid not in role.get("mcps", []):
            errors.append(f"Required MCP '{mid}' is not assigned")
        elif data_class in {"confidential", "secret", "customer_pii"}:
            errors.append(f"Required MCP '{mid}' is disabled for {data_class} data")
        elif not mcp_configured(registry.get("mcps", {}).get(mid, {})):
            errors.append(f"Required MCP '{mid}' is unavailable: no concrete server configured")
    return errors


def preflight_source(role_name: str, role: dict[str, Any], task: str, contract: str) -> str:
    full = ROOT / "slop.md"
    digest = ROOT / "slop.advisory.md"
    visual = re.search(r"\b(ui|ux|design\w*|visual\w*|frontend|front.end|accessib\w*|browser|layout|css|interface)\b", task, re.I)
    eligible = (contract == "specialist" and role_name not in {"chair", "ui_design_engineer", "frontend_engineer", "editorial_designer", "accessibility_consultant"}
                and not role.get("write_scope") and role.get("execution_sandbox", "read-only") == "read-only" and not visual)
    if eligible:
        try:
            recorded = re.search(r"SHA-256 `([a-f0-9]{64})`", digest.read_text(encoding="utf-8"))
            if recorded and recorded[1] == hashlib.sha256(full.read_bytes()).hexdigest():
                return str(digest)
        except (OSError, UnicodeError):
            pass
    return str(full)


def evidence_summary(result: dict[str, Any]) -> str:
    evidence = result.get("evidence", [])
    measured = sum(isinstance(item, dict) and item.get("type") in {"test", "measurement"} for item in evidence)
    return f"Evidence: {len(evidence)} claims, {measured} test/measurement claims (not independently verified)"
