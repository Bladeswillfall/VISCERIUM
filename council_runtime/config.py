from __future__ import annotations
import json
import os
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
COUNCIL = ROOT / ".council"

def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def apply_role_capabilities(data: dict[str, Any], assignments: dict[str, Any]) -> dict[str, Any]:
    """Apply the dedicated per-role skill and MCP configuration."""
    roles = data.get("roles", {})
    configured = assignments.get("roles")
    if not isinstance(configured, dict):
        raise ValueError("roles.json must contain a 'roles' object")
    unknown_roles = set(configured) - set(roles)
    missing_roles = set(roles) - set(configured)
    if unknown_roles or missing_roles:
        details = []
        if unknown_roles:
            details.append("unknown roles: " + ", ".join(sorted(unknown_roles)))
        if missing_roles:
            details.append("missing roles: " + ", ".join(sorted(missing_roles)))
        raise ValueError("roles.json role mismatch (" + "; ".join(details) + ")")
    for name, role in roles.items():
        keywords = role.get("routing_keywords", [])
        if not isinstance(keywords, list) or not all(isinstance(word, str) and word.strip() for word in keywords):
            raise ValueError(f"Registry '{name}.routing_keywords' must contain non-empty strings")
        assignment = configured[name]
        if not isinstance(assignment, dict):
            raise ValueError(f"roles.json entry for '{name}' must be an object")
        for source, target, known in (
            ("skills", "core_skills", data.get("skills", {})),
            ("mcps", "mcps", data.get("mcps", {})),
            ("required_mcps", "required_mcps", data.get("mcps", {})),
        ):
            values = assignment.get(source, [])
            if not isinstance(values, list) or not all(isinstance(value, str) for value in values):
                raise ValueError(f"roles.json '{name}.{source}' must be a list of strings")
            unknown = set(values) - set(known)
            if unknown:
                raise ValueError(f"roles.json '{name}.{source}' has unknown values: {', '.join(sorted(unknown))}")
            role[target] = values
        if not set(role["required_mcps"]) <= set(role["mcps"]):
            raise ValueError(f"roles.json '{name}.required_mcps' must be a subset of assigned mcps")
    return data


def registry() -> dict[str, Any]:
    return apply_role_capabilities(
        load_json(COUNCIL / "registry.json"),
        load_json(COUNCIL / "roles.json"),
    )

def policies() -> dict[str, Any]:
    return load_json(COUNCIL / "policies.json")

def schema_path(name: str) -> Path:
    return COUNCIL / "contracts" / name

def runs_dir() -> Path:
    p = COUNCIL / "runs"
    p.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(p, 0o700)
    return p

def telemetry_dir() -> Path:
    p = COUNCIL / "telemetry"
    p.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(p, 0o700)
    return p
