from __future__ import annotations
import json, time
import os
from pathlib import Path
from typing import Any
from .config import telemetry_dir

def append_jsonl(path: Path, obj: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(path.parent, 0o700)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(obj, ensure_ascii=False) + "\n")
    os.chmod(path, 0o600)

def event(run_dir: Path, event_type: str, **payload: Any) -> None:
    append_jsonl(run_dir / "events.jsonl", {
        "ts": time.time(),
        "event": event_type,
        **payload,
    })

def feedback(run_id: str, role: str, quality: int, notes: str) -> None:
    append_jsonl(telemetry_dir() / "feedback.jsonl", {
        "ts": time.time(),
        "run_id": run_id,
        "role": role,
        "quality": quality,
        "notes": notes,
    })
