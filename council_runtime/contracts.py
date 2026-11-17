from __future__ import annotations
import json
from typing import Any

class ContractError(ValueError):
    pass

def parse_json_object(text: str) -> dict[str, Any]:
    text = text.strip()
    try:
        obj = json.loads(text)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass

    # Tolerate providers that wrap the JSON in prose/fences.
    decoder = json.JSONDecoder()
    for idx, ch in enumerate(text):
        if ch != "{":
            continue
        try:
            obj, end = decoder.raw_decode(text[idx:])
            if isinstance(obj, dict):
                return obj
        except json.JSONDecodeError:
            continue
    raise ContractError("Provider output did not contain a valid JSON object.")

def validate(obj: dict[str, Any], kind: str) -> None:
    required = {
        "specialist": ["recommendation", "evidence", "risks", "confidence", "assumptions", "blocking", "next_actions"],
        "work": ["summary", "changed_files", "validation", "evidence", "risks", "confidence", "requires_human_review"],
        "chair": ["decision", "rationale", "accepted_findings", "rejected_findings", "blockers", "next_actions", "confidence", "status"],
        "control": ["action", "role", "rationale", "confidence"],
        "router": ["preset", "reason", "risk", "suggested_data_class"],
    }[kind]
    missing = [k for k in required if k not in obj]
    if missing:
        raise ContractError(f"{kind} result is missing required fields: {', '.join(missing)}")
    if "confidence" in obj and not (isinstance(obj["confidence"], int) and 0 <= obj["confidence"] <= 100):
        raise ContractError("confidence must be an integer from 0 to 100")
