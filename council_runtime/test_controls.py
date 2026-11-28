from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.control import pending, request
from council_runtime.mission import add_specialist, build_mission, execute_run, render_report, staff_mission


def _registry() -> dict:
    return {
        "providers": {
            "mock": {"kind": "mock", "enabled": True, "model": "mock", "data_classes": ["internal"], "supports_write": False},
        },
        "provider_tiers": {},
        "roles": {
            "reviewer": {"title": "Reviewer", "purpose": "Review", "provider_pool": ["mock"], "mode": "advisor", "core_skills": [], "mcps": []},
            "security_engineer": {"title": "Security", "purpose": "Secure", "provider_pool": ["mock"], "mode": "advisor", "core_skills": [], "mcps": []},
            "chair": {"title": "Chair", "purpose": "Decide", "provider_pool": ["mock"], "mode": "chair", "core_skills": [], "mcps": []},
        },
        "presets": {"review": [[{"role": "reviewer"}]]},
        "skills": {}, "mcps": {},
    }


def _policies() -> dict:
    return {
        "execution": {"max_parallel": 2, "timeout_seconds": 5, "retries_per_provider": 0, "writer_worktrees_required": True},
        "staffing": {"enabled": False}, "laya": {"enabled": False},
        "routing": {"external_router_env": "UNUSED_ROUTER", "agents_sdk": {"enabled": False}},
    }


class ControlPlaneTests(unittest.TestCase):
    def _run_dir(self, root: Path) -> Path:
        mission = build_mission("Review the service", "review", "internal", _registry())
        (root / "outputs").mkdir()
        (root / "logs").mkdir()
        (root / "mission.json").write_text(json.dumps(mission), encoding="utf-8")
        staff_mission(root, _registry(), _policies())
        return root

    def test_incompatible_specialist_is_rejected_without_changing_the_plan(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            registry = _registry()
            registry['roles']['writer'] = {**registry['roles']['reviewer'], 'mode': 'writer'}
            before = (run_dir / 'mission.json').read_bytes()
            with self.assertRaisesRegex(ValueError, 'Read-only'), patch('council_runtime.mission.recommend_staffing') as staffing:
                add_specialist(run_dir, 'writer', registry, _policies())
            staffing.assert_not_called()
            self.assertEqual((run_dir / 'mission.json').read_bytes(), before)

    def test_invalid_saved_plan_records_failure_before_starting_providers(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            path = run_dir / 'mission.json'
            mission = json.loads(path.read_text())
            mission['tasks'][0]['mode'] = 'writer'
            path.write_text(json.dumps(mission))
            with patch('council_runtime.mission.invoke') as invoke, self.assertRaisesRegex(ValueError, 'Read-only'):
                execute_run(run_dir, _registry(), _policies())
            invoke.assert_not_called()
            saved = json.loads(path.read_text())
            self.assertEqual(saved['status'], 'failed')
            self.assertIn('Read-only', saved['error'])
            self.assertIn('Read-only', render_report(run_dir))

    def test_pause_waits_for_stage_then_resume_completes(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            request(run_dir, "pause")
            paused = execute_run(run_dir, _registry(), _policies(), mock_all=True)
            self.assertEqual(paused["status"], "paused")
            resumed = execute_run(run_dir, _registry(), _policies(), mock_all=True)
        self.assertEqual(resumed["status"], "specialists_complete")

    def test_directive_is_routed_only_to_remaining_matching_roles(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            request(run_dir, "directive", message="Run a review of this work")
            mission = execute_run(run_dir, _registry(), _policies(), mock_all=True)
        self.assertEqual(mission["directives"][0]["target_roles"], [])
        self.assertEqual(mission["directives"][0]["routing"]["preset"], "review")

    def test_chair_approved_addition_runs_after_completed_evidence(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            request(run_dir, "add_specialist", message="Check security", role="security_engineer")
            with patch("council_runtime.mission._chair_control_decision", return_value={"action": "add", "role": "security_engineer", "rationale": "Needed", "confidence": 90}):
                mission = execute_run(run_dir, _registry(), _policies(), mock_all=True)
        added = next(task for task in mission["tasks"] if task["role"] == "security_engineer")
        self.assertEqual(mission["status"], "specialists_complete")
        self.assertEqual(added["status"], "complete")
        self.assertEqual(added["requested_by"], "chair")

    def test_incompatible_chair_addition_is_rejected_without_stopping_the_run(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            registry = _registry()
            registry['roles']['writer'] = {**registry['roles']['reviewer'], 'mode': 'writer'}
            request(run_dir, 'add_specialist', role='writer', message='Write changes')
            with patch('council_runtime.mission._chair_control_decision', return_value={
                    'action': 'add', 'role': 'writer', 'rationale': 'Requested', 'confidence': 90}):
                mission = execute_run(run_dir, registry, _policies(), mock_all=True)
            self.assertEqual(mission['status'], 'specialists_complete')
            self.assertFalse(pending(run_dir))
            self.assertFalse(any(task['mode'] == 'writer' for task in mission['tasks']))

    def test_scope_change_is_queued_without_changing_active_mission(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = self._run_dir(Path(temp))
            request(run_dir, "scope_change", message="Also redesign the dashboard")
            mission = execute_run(run_dir, _registry(), _policies(), mock_all=True)
        self.assertEqual(mission["task"], "Review the service")
        self.assertEqual(mission["next_sprint"][0]["message"], "Also redesign the dashboard")

    def test_pending_controls_ignores_a_partially_written_final_line(self):
        with tempfile.TemporaryDirectory() as temp:
            run_dir = Path(temp)
            request(run_dir, "pause")
            with (run_dir / "controls.jsonl").open("a", encoding="utf-8") as f:
                f.write('{"id":"partial"')
            controls = pending(run_dir)
        self.assertEqual([control["kind"] for control in controls], ["pause"])
