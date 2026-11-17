"""Small, repeatable benchmark for local advisory providers."""
from __future__ import annotations

import datetime as dt
import json
import time
from pathlib import Path
from typing import Any

from .config import ROOT, schema_path
from .providers import ProviderError, allowed_for_data, build_prompt, invoke, provider_available
from .model_info import provider_identity
from .usage import api_equivalent_cost


def load_corpus(path: Path) -> dict[str, Any]:
    corpus = json.loads(path.read_text(encoding="utf-8"))
    cases = corpus.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError("Benchmark corpus must contain at least one case.")
    for case in cases:
        if not isinstance(case, dict) or not all(isinstance(case.get(key), str) for key in ("id", "role", "task")):
            raise ValueError("Each benchmark case needs string id, role and task fields.")
        if not isinstance(case.get("required_evidence"), list) or not all(isinstance(item, str) for item in case["required_evidence"]):
            raise ValueError("Each benchmark case needs required_evidence as a string list.")
    return corpus


def _check_provider(registry: dict[str, Any], provider_id: str, data_class: str, require_local: bool) -> dict[str, Any]:
    cfg = registry["providers"].get(provider_id)
    if not cfg:
        raise ValueError(f"Unknown provider: {provider_id}")
    if require_local and cfg.get("egress") != "local":
        raise ValueError("Benchmarking is limited to providers declared with local egress.")
    if not provider_available(cfg):
        raise ValueError(f"Provider is unavailable: {provider_id}")
    if not allowed_for_data(cfg, data_class):
        raise ValueError(f"Provider '{provider_id}' does not permit benchmark data class '{data_class}'.")
    return cfg


def _score_provider(
    registry: dict[str, Any], provider_id: str, corpus: dict[str, Any], data_class: str, timeout: int, run_dir: Path
) -> dict[str, Any]:
    _check_provider(registry, provider_id, data_class, require_local=False)
    rows: list[dict[str, Any]] = []
    for case in corpus["cases"]:
        role = registry["roles"].get(case["role"])
        if not role:
            raise ValueError(f"Benchmark case '{case['id']}' has an unknown role.")
        started = time.monotonic()
        try:
            prompt = build_prompt(case["role"], role, registry, case["task"], [], "specialist", data_class)
            result, meta = invoke(
                provider_id, case["role"], role, registry, prompt, ROOT,
                schema_path("specialist_memo.schema.json"), "specialist", timeout,
                run_dir / f"{case['id']}.log", protocol_path=run_dir / f"{case['id']}.protocol.jsonl",
                activity_path=run_dir / f"{case['id']}.activity.jsonl",
                data_class=data_class,
            )
            rendered = json.dumps(result, ensure_ascii=False).lower()
            found = [item for item in case["required_evidence"] if item.lower() in rendered]
            cost = api_equivalent_cost(meta["identity"].get("model"), meta.get("usage"))
            rows.append({
                "id": case["id"], "status": "pass", "schema_valid": True,
                "evidence_coverage": round(len(found) / len(case["required_evidence"]), 3),
                "found_evidence": found, "duration_s": meta["duration_s"], "api_equivalent_cost_usd": cost,
            })
        except (ProviderError, ValueError, KeyError) as exc:
            rows.append({"id": case["id"], "status": "fail", "schema_valid": False, "error": str(exc), "duration_s": round(time.monotonic() - started, 3)})
    passed = [row for row in rows if row["status"] == "pass"]
    complete_costs = [row.get("api_equivalent_cost_usd") for row in rows]
    return {
        "provider": provider_id,
        "model": provider_identity(provider_id, registry, ROOT).get("model"),
        "data_class": data_class,
        "cases": rows,
        "schema_valid_rate": round(len(passed) / len(rows), 3),
        "failure_rate": round((len(rows) - len(passed)) / len(rows), 3),
        "mean_evidence_coverage": round(sum(row.get("evidence_coverage", 0) for row in rows) / len(rows), 3),
        "mean_duration_s": round(sum(row["duration_s"] for row in rows) / len(rows), 3),
        "api_equivalent_cost_usd": round(sum(complete_costs), 6) if all(cost is not None for cost in complete_costs) else None,
    }


def run_benchmark(
    registry: dict[str, Any], provider_id: str, corpus_path: Path, timeout: int, baseline_id: str | None = None
) -> dict[str, Any]:
    corpus = load_corpus(corpus_path)
    data_class = str(corpus.get("data_class", "internal"))
    _check_provider(registry, provider_id, data_class, require_local=True)
    run_dir = ROOT / ".council" / "benchmarks" / "runs" / dt.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    run_dir.mkdir(parents=True, exist_ok=False)
    summary = _score_provider(registry, provider_id, corpus, data_class, timeout, run_dir / provider_id)
    summary["corpus"] = str(corpus_path)
    if baseline_id:
        baseline = _score_provider(registry, baseline_id, corpus, data_class, timeout, run_dir / baseline_id)
        summary["baseline"] = baseline
        summary["comparison"] = {
            "evidence_coverage_delta": round(summary["mean_evidence_coverage"] - baseline["mean_evidence_coverage"], 3),
            "latency_delta_s": round(summary["mean_duration_s"] - baseline["mean_duration_s"], 3),
            "schema_valid_rate_delta": round(summary["schema_valid_rate"] - baseline["schema_valid_rate"], 3),
        }
    (run_dir / "result.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    return summary
