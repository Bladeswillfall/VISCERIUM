from __future__ import annotations

import os
from pathlib import Path
from typing import Any

try:
    import tomllib
except Exception:  # pragma: no cover
    tomllib = None

from .config import ROOT


def _read_toml(path: Path) -> dict[str, Any]:
    if tomllib is None or not path.exists():
        return {}
    try:
        with path.open("rb") as f:
            data = tomllib.load(f)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _project_codex_configs(cwd: Path) -> list[Path]:
    """Return project .codex/config.toml files from repo root toward cwd.

    We only walk inside the Council ROOT so we do not accidentally treat unrelated
    parent folders as project configuration.
    """
    try:
        root = ROOT.resolve()
        current = cwd.resolve()
        current.relative_to(root)
    except Exception:
        current = ROOT.resolve()
        root = ROOT.resolve()

    chain: list[Path] = []
    p = current
    while True:
        chain.append(p)
        if p == root:
            break
        if p.parent == p:
            break
        p = p.parent
    chain.reverse()
    return [p / ".codex" / "config.toml" for p in chain if (p / ".codex" / "config.toml").exists()]


def _codex_effective_config(cwd: Path) -> tuple[dict[str, Any], list[str]]:
    merged: dict[str, Any] = {}
    sources: list[str] = []

    # Lowest practical local layer first. Cloud/system/built-in defaults cannot be
    # resolved reliably from the headless JSON stream, so if no local model is set
    # we report the model as unresolved instead of guessing.
    system = Path("/etc/codex/config.toml")
    if system.exists():
        merged.update(_read_toml(system)); sources.append(str(system))

    codex_home = Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex"))).expanduser()
    user = codex_home / "config.toml"
    if user.exists():
        merged.update(_read_toml(user)); sources.append(str(user))

    for path in _project_codex_configs(cwd):
        merged.update(_read_toml(path)); sources.append(str(path))

    return merged, sources


def provider_identity(provider_id: str, registry: dict[str, Any], cwd: Path | None = None) -> dict[str, Any]:
    cfg = registry["providers"][provider_id]
    kind = cfg.get("kind", "unknown")
    cwd = cwd or ROOT

    explicit_model = cfg.get("model")
    reasoning = cfg.get("reasoning")
    model_source = "registry" if explicit_model and explicit_model != "auto" else None
    model = explicit_model if explicit_model and explicit_model != "auto" else None

    if kind == "codex":
        local, sources = _codex_effective_config(cwd)
        if model is None and isinstance(local.get("model"), str):
            model = local["model"]
            model_source = sources[-1] if sources else "codex config"
        # Council's provider config is passed on the CLI and therefore wins.
        if not reasoning and isinstance(local.get("model_reasoning_effort"), str):
            reasoning = local["model_reasoning_effort"]
        if model is None:
            model = "Codex default (?)"
            model_source = "unresolved runtime default"
    elif kind == "gemini":
        model = model or "Gemini auto"
    elif kind == "claude":
        model = model or "Claude default"
    elif kind == "mock":
        model = model or "deterministic"
    else:
        model = model or provider_id

    return {
        "provider": provider_id,
        "kind": kind,
        "model": model,
        "reasoning": reasoning,
        "model_source": model_source,
    }


def identity_label(identity: dict[str, Any], compact: bool = False) -> str:
    model = str(identity.get("model") or identity.get("provider") or "?")
    effort = identity.get("reasoning")
    if compact and len(model) > 24:
        model = model[:23] + "…"
    return f"{model} · {effort}" if effort else model
