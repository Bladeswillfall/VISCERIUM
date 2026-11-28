from __future__ import annotations

import unittest

from council_runtime.cli import _skill_detected
from council_runtime.config import apply_role_capabilities, registry
from council_runtime.capabilities import skill_path, skill_status
from council_runtime.providers import build_prompt


class RoleCapabilitiesTests(unittest.TestCase):
    def test_separate_role_config_drives_skills_and_mcps(self):
        role = registry()["roles"]["frontend_engineer"]
        self.assertEqual(role["core_skills"], ["ponytail", "testing", "caveman", "frontend_design", "ui_sdk", "shadcn_lint"])
        self.assertEqual(role["mcps"], ["ui_skills", "browser"])

    def test_caveman_is_assigned_to_every_non_chair_role(self):
        roles = registry()["roles"]
        self.assertNotIn("caveman", roles["chair"]["core_skills"])
        self.assertTrue(all("caveman" in role["core_skills"] for name, role in roles.items() if name != "chair"))

    def test_ui_sdk_policy_is_discoverable_in_assigned_role_prompts(self):
        r = registry()
        expected = {"chair", "architect", "ui_design_engineer", "frontend_engineer",
                    "editorial_designer", "fullstack_engineer", "test_engineer",
                    "accessibility_consultant", "performance_engineer", "dependency_specialist"}
        self.assertEqual({name for name, role in r["roles"].items() if "ui_sdk" in role["core_skills"]}, expected)
        cfg = r["skills"]["ui_sdk"]
        self.assertEqual(skill_status("ui_sdk", cfg)["status"], "installed")
        path = skill_path("ui_sdk", cfg)
        upstream = path.parents[3] / ".agents/skills/ui-sdk/SKILL.md"
        self.assertTrue(upstream.is_file())
        self.assertIn("../../../.agents/skills/ui-sdk/SKILL.md", path.read_text())
        self.assertTrue((upstream.parent / "references/web-components.md").is_file())
        self.assertTrue((upstream.parent / "references/testing.md").is_file())
        for name in expected:
            with self.subTest(role=name):
                role = r["roles"][name]
                contract = "chair" if name == "chair" else "work" if role["mode"] == "writer" else "specialist"
                prompt = build_prompt(name, role, r, "Evaluate UI SDK for reader settings", [], contract)
                self.assertIn("ui_sdk [installed]", prompt)
                self.assertIn(f"Read all of {path} before use", prompt)

    def test_shadcn_lint_is_discoverable_only_in_assigned_role_prompts(self):
        r = registry()
        expected = {"chair", "architect", "ui_design_engineer", "frontend_engineer",
                    "editorial_designer", "fullstack_engineer", "test_engineer",
                    "accessibility_consultant", "dependency_specialist"}
        cfg = r["skills"]["shadcn_lint"]
        self.assertEqual(skill_status("shadcn_lint", cfg)["status"], "installed")
        path = skill_path("shadcn_lint", cfg)
        self.assertEqual(path.name, "SKILL.md")
        self.assertTrue((path.parent / "references/upstream.md").is_file())
        for name, role in r["roles"].items():
            with self.subTest(role=name):
                self.assertEqual("shadcn_lint" in role["core_skills"], name in expected)
                contract = "chair" if name == "chair" else "work" if role["mode"] == "writer" else "specialist"
                prompt = build_prompt(name, role, r, "Review site component styling", [], contract)
                if name in expected:
                    self.assertIn("shadcn_lint [installed]", prompt)
                    self.assertIn(f"Read all of {path} before use", prompt)
                else:
                    self.assertNotIn("shadcn_lint [installed]", prompt)

    def test_test_engineer_has_concrete_browser_test_skill_and_mcp(self):
        role = registry()["roles"]["test_engineer"]
        self.assertIn("browser_testing", role["core_skills"])
        self.assertIn("council_telemetry", role["core_skills"])
        self.assertNotIn("browser", role["mcps"])
        self.assertIn("playwright", role["mcps"])

    def test_new_capabilities_are_limited_to_their_own_roles(self):
        roles = registry()["roles"]
        self.assertIn("security_scanning", roles["security_engineer"]["core_skills"])
        self.assertIn("supply_chain_review", roles["dependency_specialist"]["core_skills"])
        self.assertIn("github_release_readonly", roles["release_engineer"]["core_skills"])
        self.assertNotIn("github", roles["release_engineer"]["mcps"])
        self.assertIn("laya_decision_support", roles["chair"]["core_skills"])
        self.assertIn("laya_decision_support", roles["dispatcher"]["core_skills"])

    def test_skill_with_missing_required_binary_is_not_reported_ready(self):
        self.assertFalse(_skill_detected("scanner", {"kind": "local", "required_binaries": ["definitely-not-installed"]}))

    def test_installed_ponytail_plugin_is_detected(self):
        self.assertTrue(_skill_detected("ponytail", {"kind": "external_local"}))

    def test_unknown_configured_capability_is_rejected(self):
        data = {"roles": {"reviewer": {}}, "skills": {}, "mcps": {}}
        assignments = {"roles": {"reviewer": {"skills": ["not_a_skill"], "mcps": []}}}
        with self.assertRaisesRegex(ValueError, "unknown values"):
            apply_role_capabilities(data, assignments)
