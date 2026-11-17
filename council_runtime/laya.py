"""Bounded local Laya decisions for Council routing and staffing."""
from __future__ import annotations

import json
import os
from typing import Any
from urllib.error import URLError
from urllib.request import Request, urlopen

from .providers import redact_prompt_text

_MAX_RESPONSE_BYTES = 1_000_000


def _json_response(response: Any) -> dict[str, Any]:
    body = response.read(_MAX_RESPONSE_BYTES + 1)
    if len(body) > _MAX_RESPONSE_BYTES:
        raise LayaError("Laya response exceeded the 1 MB safety limit.")
    return json.loads(body.decode("utf-8"))


class LayaError(RuntimeError):
    """Laya was unavailable or did not produce a safe bounded choice."""


def _settings(config: dict[str, Any]) -> tuple[str, float, float]:
    url = os.environ.get(str(config.get("url_env", "LAYA_URL")), str(config.get("url", "http://127.0.0.1:8765")))
    return url.rstrip("/"), float(config.get("timeout_seconds", 5)), float(config.get("minimum_confidence", 0.6))


def health(config: dict[str, Any]) -> tuple[bool, str]:
    if not config.get("enabled"):
        return False, "disabled by policy"
    url, timeout, _ = _settings(config)
    try:
        with urlopen(f"{url}/health", timeout=timeout) as response:
            body = _json_response(response)
    except (OSError, URLError, ValueError, LayaError) as exc:
        return False, str(exc)
    if body.get("status") == "ok" and body.get("ready") is not False:
        return True, "ready"
    return False, str(body.get("error", "not ready"))


def _predict(state: dict[str, Any], questions: dict[str, Any], config: dict[str, Any]) -> dict[str, Any]:
    url, timeout, _ = _settings(config)
    request = Request(
        f"{url}/predict",
        data=json.dumps({"state": state, "questions": questions}, ensure_ascii=False).encode("utf-8"),
        headers={"content-type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            body = _json_response(response)
    except (OSError, URLError, ValueError) as exc:
        raise LayaError(f"Laya unavailable: {exc}") from exc
    if not isinstance(body.get("answers"), dict):
        raise LayaError("Laya returned no answers.")
    return body


def _answer(body: dict[str, Any], question_id: str, allowed: set[str], minimum: float) -> tuple[str, float]:
    answer = body["answers"].get(question_id)
    if not isinstance(answer, dict) or not isinstance(answer.get("choice"), str):
        raise LayaError(f"Laya did not choose {question_id}.")
    selected = answer["choice"]
    probabilities = answer.get("probabilities", {})
    confidence = probabilities.get(selected, body.get("confidence", {}).get(question_id, 0)) if isinstance(probabilities, dict) else 0
    try:
        confidence = float(confidence)
    except (TypeError, ValueError):
        confidence = 0.0
    if selected not in allowed or confidence < minimum:
        raise LayaError(
            f"Laya choice for {question_id} was outside policy or {confidence:.0%} below the {minimum:.0%} confidence threshold."
        )
    return selected, confidence


def _routing_candidates(primary: str, presets: dict[str, Any]) -> list[str]:
    alternatives = {
        "dependency_review": ["review", "architecture"],
        "duplication_review": ["review", "architecture"],
        "frontend": ["feature", "review"],
        "editorial": ["feature", "review"],
        "backend": ["feature", "review", "architecture"],
        "bug": ["feature", "review", "architecture"],
        "architecture": ["feature", "review"],
    }.get(primary, ["feature", "review", "architecture"])
    return [name for name in dict.fromkeys([primary, *alternatives]) if name in presets][:6]


def recommend_preset(task: str, registry: dict[str, Any], config: dict[str, Any], fallback: dict[str, Any]) -> dict[str, Any]:
    if not config.get("enabled"):
        raise LayaError("Laya is disabled by policy.")
    candidates = _routing_candidates(str(fallback["preset"]), registry["presets"])
    if len(candidates) < 2:
        raise LayaError("Not enough bounded preset options for Laya.")
    criteria = {
        name: "Roles: " + ", ".join(spec["role"] for stage in registry["presets"][name] for spec in stage)
        for name in candidates
    }
    body = _predict(
        {"mission": redact_prompt_text(task), "candidates": criteria},
        {"selected": {"type": "choice", "instructions": "Choose the smallest Council preset that fully covers this mission.", "criteria": criteria}},
        config,
    )
    selected, confidence = _answer(body, "selected", set(candidates), _settings(config)[2])
    return {
        **fallback,
        "preset": selected,
        "reason": f"Laya advisory selected from bounded presets (confidence {confidence:.0%}).",
        "source": "laya",
        "confidence": confidence,
    }


def recommend_staffing(task: str, candidates: list[dict[str, Any]], config: dict[str, Any]) -> dict[str, str]:
    if not config.get("enabled"):
        raise LayaError("Laya is disabled by policy.")
    defaults: dict[str, str] = {}
    questions: dict[str, Any] = {}
    bounded: dict[str, set[str]] = {}
    state_tasks = []
    for item in candidates:
        providers = item.get("providers", [])
        ids = [str(provider.get("id")) for provider in providers if provider.get("id")]
        if not ids:
            raise LayaError(f"No eligible providers for {item.get('id')}.")
        defaults[str(item["id"])] = ids[0]
        if not 2 <= len(ids) <= 6:
            continue
        question_id = f"select_{item['id']}"
        criteria = {
            str(provider["id"]): (
                f"{provider.get('model') or provider['id']} · {provider.get('reasoning') or 'default'} reasoning. "
                f"Provider tier {index + 1} of {len(providers)}, ordered from least to most costly."
            )
            for index, provider in enumerate(providers)
        }
        bounded[question_id] = set(criteria)
        questions[question_id] = {
            "type": "choice",
            "instructions": f"Choose the least expensive adequate provider for {item['role']} ({item['mode']}).",
            "criteria": criteria,
        }
        state_tasks.append({"id": item["id"], "role": item["role"], "mode": item["mode"], "providers": criteria})
    if not questions:
        raise LayaError("No task has a bounded provider choice for Laya.")
    body = _predict({"mission": redact_prompt_text(task), "tasks": state_tasks}, questions, config)
    minimum = _settings(config)[2]
    for question_id, allowed in bounded.items():
        selected, _ = _answer(body, question_id, allowed, minimum)
        defaults[question_id.removeprefix("select_")] = selected
    return defaults
