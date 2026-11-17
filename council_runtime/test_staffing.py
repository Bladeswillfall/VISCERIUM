from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.mission import build_mission, staff_mission


class StaffingTests(unittest.TestCase):
    def test_sdk_fallback_preserves_the_role_pool(self):
        registry = {
            "providers": {
                "fast": {"kind": "mock", "enabled": True, "model": "fast", "data_classes": ["internal"], "supports_write": False},
                "standard": {"kind": "mock", "enabled": True, "model": "standard", "data_classes": ["internal"], "supports_write": False},
            },
            "provider_tiers": {},
            "roles": {
                "reviewer": {"provider_pool": ["fast"], "mode": "advisor"},
                "chair": {"provider_pool": ["standard"], "mode": "chair"},
            },
            "presets": {"review": [[{"role": "reviewer"}]]},
        }
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / "mission.json").write_text(json.dumps(build_mission("Review", "review", "internal", registry)), encoding="utf-8")
            staffed = staff_mission(run_dir, registry, {"staffing": {"enabled": False}})
        self.assertEqual(staffed["staffing"]["source"], "role_pool")
        self.assertIn("disabled", staffed["staffing"]["reason"])
        self.assertEqual(staffed["staffing"]["assignments"], {"T001": "fast", "CHAIR": "standard"})

    def test_sdk_plan_is_persisted_on_each_task(self):
        registry = {
            "providers": {
                "fast": {"kind": "mock", "enabled": True, "model": "fast", "data_classes": ["internal"], "supports_write": False},
                "deep": {"kind": "mock", "enabled": True, "model": "deep", "data_classes": ["internal"], "supports_write": False},
            },
            "provider_tiers": {},
            "roles": {
                "reviewer": {"staffing_pool": ["fast", "deep"], "provider_pool": ["fast"], "mode": "advisor"},
                "chair": {"staffing_pool": ["fast", "deep"], "provider_pool": ["fast"], "mode": "chair"},
            },
            "presets": {"review": [[{"role": "reviewer"}]]},
        }
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / "mission.json").write_text(json.dumps(build_mission("Review", "review", "internal", registry)), encoding="utf-8")
            with patch("council_runtime.mission.staff_tasks", return_value={"T001": "deep", "CHAIR": "deep"}):
                staffed = staff_mission(run_dir, registry, {"staffing": {"enabled": True}})
        self.assertEqual(staffed["staffing"]["source"], "agents_sdk")
        self.assertIsNone(staffed["staffing"]["reason"])
        self.assertEqual(staffed["tasks"][0]["staffing_provider"], "deep")

    def test_laya_plan_is_persisted_on_each_task(self):
        registry = {
            "providers": {
                "fast": {"kind": "mock", "enabled": True, "model": "fast", "data_classes": ["internal"], "supports_write": False},
                "deep": {"kind": "mock", "enabled": True, "model": "deep", "data_classes": ["internal"], "supports_write": False},
            },
            "provider_tiers": {},
            "roles": {
                "reviewer": {"staffing_pool": ["fast", "deep"], "provider_pool": ["fast"], "mode": "advisor"},
                "chair": {"staffing_pool": ["fast", "deep"], "provider_pool": ["fast"], "mode": "chair"},
            },
            "presets": {"review": [[{"role": "reviewer"}]]},
        }
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            (run_dir / "mission.json").write_text(json.dumps(build_mission("Review", "review", "internal", registry)), encoding="utf-8")
            with patch("council_runtime.mission.recommend_staffing", return_value={"T001": "deep", "CHAIR": "deep"}):
                staffed = staff_mission(run_dir, registry, {"laya": {"enabled": True}, "staffing": {"enabled": False}})
        self.assertEqual(staffed["staffing"]["source"], "laya")
        self.assertEqual(staffed["tasks"][0]["staffing_provider"], "deep")
