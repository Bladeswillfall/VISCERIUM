from __future__ import annotations

import sys
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.config import registry
from council_runtime.providers import allowed_for_data, build_prompt, invoke
from council_runtime.mission import create_run


class ProviderTests(unittest.TestCase):
    def test_council_model_tiers_are_explicit(self):
        providers = registry()["providers"]
        self.assertEqual(providers["codex_fast"]["model"], "gpt-5.6-luna")
        self.assertEqual(providers["codex_default"]["model"], "gpt-5.6-terra")
        self.assertEqual(providers["codex_sol"]["model"], "gpt-5.6-sol")
        self.assertEqual(providers["codex_sol"]["reasoning"], "xhigh")
        self.assertIn("codex_sol", registry()["provider_tiers"]["codex"])
        self.assertIn("codex_sol", registry()["roles"]["security_engineer"]["staffing_pool"])

    def test_command_provider_receives_prompt_and_validates_json(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            provider = {
                "kind": "command",
                "model": "test-model",
                "command": [
                    sys.executable,
                    "-c",
                    "import sys\nassert sys.stdin.read() == 'prompt'\nprint('{\\\"recommendation\\\":\\\"ok\\\",\\\"evidence\\\":[],\\\"risks\\\":[],\\\"confidence\\\":100,\\\"assumptions\\\":[],\\\"blocking\\\":false,\\\"next_actions\\\":[]}')",
                ],
            }
            result, _ = invoke(
                "external", "reviewer", {}, {"providers": {"external": provider}}, "prompt", root,
                root / "schema.json", "specialist", 10, root / "provider.log",
            )
        self.assertEqual(result["recommendation"], "ok")

    def test_codex_fast_passes_its_explicit_model(self):
        captured = []
        response = '{"recommendation":"ok","evidence":[],"risks":[],"confidence":100,"assumptions":[],"blocking":false,"next_actions":[]}'
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            config = registry()
            with patch("council_runtime.providers._run_codex_jsonl", side_effect=lambda argv, *args: (captured.append(argv) or response, "log")):
                invoke(
                    "codex_fast", "reviewer", {"mcps": []}, config, "prompt", root,
                    root / "schema.json", "specialist", 10, root / "provider.log",
                )
        self.assertIn("--model", captured[0])
        self.assertEqual(captured[0][captured[0].index("--model") + 1], "gpt-5.6-luna")

    def test_codex_sol_passes_its_explicit_model(self):
        captured = []
        response = '{"recommendation":"ok","evidence":[],"risks":[],"confidence":100,"assumptions":[],"blocking":false,"next_actions":[]}'
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            config = registry()
            with patch("council_runtime.providers._run_codex_jsonl", side_effect=lambda argv, *args: (captured.append(argv) or response, "log")):
                _, meta = invoke(
                    "codex_sol", "reviewer", {"mcps": []}, config, "prompt", root,
                    root / "schema.json", "specialist", 10, root / "provider.log",
                )
        self.assertIn("--model", captured[0])
        self.assertEqual(captured[0][captured[0].index("--model") + 1], "gpt-5.6-sol")

    def test_test_engineer_uses_workspace_write_for_temporary_test_files(self):
        captured = []
        response = '{"recommendation":"ok","evidence":[],"risks":[],"confidence":100,"assumptions":[],"blocking":false,"next_actions":[]}'
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            config = registry()
            with patch("council_runtime.providers._run_codex_jsonl", side_effect=lambda argv, *args: (captured.append(argv) or response, "log")):
                _, meta = invoke(
                    "codex_fast", "test_engineer", {"mcps": [], "execution_sandbox": "workspace-write"}, config, "prompt", root,
                    root / "schema.json", "specialist", 10, root / "provider.log",
                )
        self.assertEqual(captured[0][captured[0].index("--sandbox") + 1], "workspace-write")
        self.assertEqual(meta["execution_environment"]["sandbox"], "workspace-write")

    def test_secret_work_rejects_remote_provider_and_redacts_prompt_material(self):
        self.assertFalse(allowed_for_data({"egress": "remote", "data_classes": ["secret"]}, "secret"))
        prompt = build_prompt(
            "reviewer", {"title": "Reviewer", "purpose": "Review", "mcps": ["browser"]},
            {"mcps": {"browser": {"description": "Browser", "tools": ["open"]}}},
            "token=top-secret-value sk-abcdefghijklmnopqrstuvwxyz", [{"token": "top-secret-value"}], "specialist", "secret",
        )
        self.assertNotIn("top-secret-value", prompt)
        self.assertNotIn("sk-abcdefghijklmnopqrstuvwxyz", prompt)
        self.assertIn("MCP / TOOL CAPABILITIES ASSIGNED TO THIS ROLE\n- none", prompt)

    def test_caveman_and_chair_evidence_authority_rules_are_in_the_prompt(self):
        registry = {"skills": {"caveman": {"description": "Compact"}}, "mcps": {}}
        compact = build_prompt("reviewer", {"title": "Reviewer", "purpose": "Review", "core_skills": ["caveman"]}, registry, "x", [], "specialist")
        chair = build_prompt("chair", {"title": "Chair", "purpose": "Integrate", "core_skills": []}, registry, "x", [], "chair")
        self.assertIn("Be concise", compact)
        self.assertIn("sandbox observation", compact)
        self.assertIn("Reconcile conflicting specialist evidence", chair)

    def test_new_mission_artifacts_are_private_to_the_current_user(self):
        config = registry()
        run_dir = create_run("Check permissions", "review", "internal", config)
        try:
            self.assertEqual(os.stat(run_dir).st_mode & 0o777, 0o700)
            self.assertEqual(os.stat(run_dir / "mission.json").st_mode & 0o777, 0o600)
        finally:
            import shutil
            shutil.rmtree(run_dir)
