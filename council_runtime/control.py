"""Append-only user controls for a live Council run."""
from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any

from .telemetry import event


def request(run_dir: Path, kind: str, **payload: Any) -> str:
    control_id = f"C{int(time.time() * 1000)}-{os.urandom(2).hex()}"
    record = {"id": control_id, "kind": kind, "ts": time.time(), **payload}
    with (run_dir / "controls.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")
    os.chmod(run_dir / "controls.jsonl", 0o600)
    event(run_dir, "control_requested", control_id=control_id, kind=kind)
    return control_id


def pending(run_dir: Path) -> list[dict[str, Any]]:
    path = run_dir / "controls.jsonl"
    if not path.exists():
        return []
    requests: dict[str, dict[str, Any]] = {}
    resolved: set[str] = set()
    try:
        with path.open("r", encoding="utf-8") as f:
            for line in f:
                try:
                    item = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if item.get("event") == "resolved":
                    resolved.add(str(item.get("id")))
                elif item.get("id") and item.get("kind"):
                    requests[str(item["id"])] = item
    except OSError:
        return []
    return [item for control_id, item in requests.items() if control_id not in resolved]


def resolve(run_dir: Path, control_id: str, outcome: str, **payload: Any) -> None:
    record = {"id": control_id, "event": "resolved", "outcome": outcome, "ts": time.time(), **payload}
    with (run_dir / "controls.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")
    os.chmod(run_dir / "controls.jsonl", 0o600)
    event(run_dir, "control_resolved", control_id=control_id, outcome=outcome)
