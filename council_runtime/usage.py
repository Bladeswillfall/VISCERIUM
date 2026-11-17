from __future__ import annotations

from pathlib import Path
from typing import Any

from .activity import load_activity

# API-equivalent reference rates per 1M text tokens.
# Reference: https://developers.openai.com/api/docs/pricing (checked 2026-10-05). These are estimates only;
# a Codex run authenticated through a ChatGPT plan may not create a per-run API bill.
# `council` deliberately labels these values API-equivalent rather than actual cost.
PRICING_USD_PER_MILLION: dict[str, dict[str, float]] = {
    "gpt-6.1-sol": {"input": 2.00, "cached_input": 0.10, "output": 10.00},
    "gpt-6-sol": {"input": 2.00, "cached_input": 0.20, "output": 10.00},
    "gpt-6-luna": {"input": 0.10, "cached_input": 0.01, "output": 0.50},
    "gpt-5.6-sol": {"input": 4.00, "cached_input": 0.40, "output": 20.00},
}


def usage_from_activity(path: Path) -> dict[str, int] | None:
    """Return the last complete usage snapshot emitted for one provider turn."""
    activity = load_activity(path)
    snapshots = [a.get("usage") for a in activity if a.get("kind") == "usage" and isinstance(a.get("usage"), dict)]
    if not snapshots:
        return None
    raw = snapshots[-1]
    return {
        "input_tokens": int(raw.get("input_tokens", 0) or 0),
        "cached_input_tokens": int(raw.get("cached_input_tokens", 0) or 0),
        "output_tokens": int(raw.get("output_tokens", 0) or 0),
        "reasoning_output_tokens": int(raw.get("reasoning_output_tokens", 0) or 0),
    }


def add_usage(a: dict[str, int], b: dict[str, int] | None) -> dict[str, int]:
    if not b:
        return dict(a)
    out = dict(a)
    for key in ("input_tokens", "cached_input_tokens", "output_tokens", "reasoning_output_tokens"):
        out[key] = int(out.get(key, 0)) + int(b.get(key, 0))
    return out


def api_equivalent_cost(model: str | None, usage: dict[str, int] | None) -> float | None:
    """Estimate standard API text-token cost for a known model.

    This is not an invoice. It intentionally ignores non-token tool charges,
    service-tier/regional multipliers and long-context surcharges.
    """
    if not model or not usage:
        return None
    rates = PRICING_USD_PER_MILLION.get(str(model).lower())
    if not rates:
        return None
    input_tokens = int(usage.get("input_tokens", 0))
    cached = int(usage.get("cached_input_tokens", 0))
    # Codex usage reports cached tokens as a subset of input tokens.
    uncached = max(0, input_tokens - cached)
    output = int(usage.get("output_tokens", 0))
    return (
        uncached * rates["input"]
        + cached * rates["cached_input"]
        + output * rates["output"]
    ) / 1_000_000.0


def run_usage(run_dir: Path) -> dict[str, Any]:
    """Collect usage for specialists + chair, including an API-equivalent estimate."""
    import json

    mission_path = run_dir / "mission.json"
    if not mission_path.exists():
        return {"rows": [], "total": {}}
    mission = json.loads(mission_path.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    total: dict[str, int] = {
        "input_tokens": 0,
        "cached_input_tokens": 0,
        "output_tokens": 0,
        "reasoning_output_tokens": 0,
    }
    total_cost = 0.0
    cost_complete = True

    for task in mission.get("tasks", []):
        tid = task.get("id")
        op = run_dir / "outputs" / f"{tid}.json"
        output: dict[str, Any] = {}
        if op.exists():
            try:
                output = json.loads(op.read_text(encoding="utf-8"))
            except Exception:
                output = {}
        meta = output.get("meta") or {}
        identity = meta.get("identity") or {}
        usage = meta.get("usage") or usage_from_activity(run_dir / "activity" / f"{tid}.jsonl")
        cost = api_equivalent_cost(identity.get("model"), usage)
        if usage:
            total = add_usage(total, usage)
        if cost is None:
            cost_complete = False
        else:
            total_cost += cost
        rows.append({
            "id": tid,
            "role": task.get("role"),
            "model": identity.get("model") or task.get("provider") or "?",
            "reasoning": identity.get("reasoning"),
            "usage": usage,
            "api_equivalent_cost_usd": cost,
        })

    chair_path = run_dir / "chair.json"
    if chair_path.exists():
        try:
            chair = json.loads(chair_path.read_text(encoding="utf-8"))
        except Exception:
            chair = {}
        meta = chair.get("meta") or {}
        identity = meta.get("identity") or {}
        usage = meta.get("usage") or usage_from_activity(run_dir / "activity" / "CHAIR.jsonl")
        cost = api_equivalent_cost(identity.get("model"), usage)
        if usage:
            total = add_usage(total, usage)
        if cost is None:
            cost_complete = False
        else:
            total_cost += cost
        rows.append({
            "id": "CHAIR",
            "role": "chair",
            "model": identity.get("model") or chair.get("provider") or "?",
            "reasoning": identity.get("reasoning"),
            "usage": usage,
            "api_equivalent_cost_usd": cost,
        })

    return {
        "rows": rows,
        "total": total,
        "api_equivalent_cost_usd": total_cost if rows and cost_complete else None,
        "cost_is_estimate": True,
    }
