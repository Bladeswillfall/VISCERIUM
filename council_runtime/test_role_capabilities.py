from __future__ import annotations

import unittest

from council_runtime.cli import _skill_detected
from council_runtime.config import apply_role_capabilities, registry


class RoleCapabilitiesTests(unittest.TestCase):
    def test_separate_role_config_drives_skills_and_mcps(self):
        role = registry()["roles"]["frontend_engineer"]
        self.assertEqual(role["core_skills"], ["ponytail", "testing", "caveman", "frontend_design"])
        self.assertEqual(role["mcps"], ["ui_skills", "browser"])

    def test_caveman_is_assigned_to_every_non_chair_role(self):
        roles = registry()["roles"]
        self.assertNotIn("caveman", roles["chair"]["core_skills"])
        self.assertTrue(all("caveman" in role["core_skills"] for name, role in roles.items() if name != "chair"))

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
