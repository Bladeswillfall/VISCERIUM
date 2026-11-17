from __future__ import annotations

import tomllib
import unittest
from unittest.mock import patch

from council_runtime.capabilities import mcp_configured, skill_status
from council_runtime.config import ROOT, policies, registry
from council_runtime.contracts import validate
from council_runtime.mission import build_mission
from council_runtime.providers import _codex_overrides
from council_runtime.routing import heuristic, route
from council_runtime import test_capabilities
from council_runtime.providers import ProviderError


BRIEF = "Research five real-world examples of refined navigation, editorial typography and subtle UI motion suitable for VISCERIUM. Compare them, identify useful patterns and recommend improvements. Do not modify the website."


class DesignToolkitTests(unittest.TestCase):
    def test_stdio_config_and_native_override_round_trip(self):
        r = registry()
        role = r["roles"]["scout"]
        args = _codex_overrides(role, r)
        parsed = tomllib.loads("\n".join(args[1::2]))
        server = parsed["mcp_servers"]["awwwards"]
        self.assertEqual(server["command"], "node")
        self.assertEqual(server["cwd"], str(ROOT))
        self.assertEqual(server["env"]["AWWWARDS_AUTO_UPDATE"], "0")
        self.assertEqual(server["env_vars"], [])
        self.assertEqual(server["enabled_tools"], r["mcps"]["awwwards"]["tools"])
        self.assertFalse(server["required"])
        self.assertFalse(parsed["mcp_servers"]["playwright"]["enabled"])
        for cfg in ({"kind": "stdio"}, {"kind": "stdio", "command": "node", "args": "shell string"},
                    {"kind": "stdio", "command": "node", "env": {"KEY": 1}}):
            self.assertFalse(mcp_configured(cfg))
        self.assertTrue(mcp_configured(r["mcps"]["awwwards"]))

    def test_read_only_brief_never_enters_a_writer_or_remote_router(self):
        r = registry()
        with patch("council_runtime.routing.recommend_preset") as laya, patch("council_runtime.routing.route_task") as sdk:
            result = route(BRIEF, r, policies())
        laya.assert_not_called()
        sdk.assert_not_called()
        validate({k: v for k, v in result.items() if k != "source"}, "router")
        self.assertEqual(result["preset"], "design_research")
        mission = build_mission(BRIEF, result["preset"], "public", r)
        self.assertEqual([t["role"] for t in mission["tasks"]], ["scout", "ui_design_engineer", "accessibility_consultant"])
        self.assertTrue(all(t["mode"] == "advisor" and not r["roles"][t["role"]]["write_scope"] for t in mission["tasks"]))
        self.assertEqual(mission["tasks"][1]["depends_on"], ["T001"])
        self.assertEqual(mission["tasks"][2]["depends_on"], ["T002"])
        self.assertEqual(heuristic("Research five examples of UI navigation and recommend how to improve VISCERIUM.")["preset"], "design_research")
        self.assertEqual(heuristic("Compare typography references and propose how to fix navigation.")["preset"], "design_research")

    def test_authorised_frontend_work_still_reaches_writer_and_qa(self):
        r = registry()
        self.assertEqual(heuristic("Research UI references and implement the frontend navigation")['preset'], 'frontend')
        mission = build_mission("Improve frontend navigation", "frontend", "public", r)
        self.assertTrue(any(t["role"] == "frontend_engineer" and t["mode"] == "writer" for t in mission["tasks"]))
        self.assertTrue(any(t["role"] == "test_engineer" for t in mission["tasks"]))

    def test_roles_resolve_instructions_and_restrict_new_tools(self):
        r = registry()
        for mid, expected in {"inspo": {"scout"}, "awwwards": {"scout"},
                              "playwright": {"test_engineer", "accessibility_consultant"}}.items():
            actual = {name for name, role in r["roles"].items() if mid in role["mcps"]}
            self.assertEqual(actual, expected)
            for name in actual:
                for sid in set(r["roles"][name]["core_skills"]) & {"design_research", "frontend_design", "ui_review", "browser_testing"}:
                    self.assertEqual(skill_status(sid, r["skills"][sid])["status"], "installed")
        self.assertNotIn("build_project", r["mcps"]["awwwards"]["tools"])
        self.assertNotIn("browser_evaluate", r["mcps"]["playwright"]["tools"])
        self.assertNotIn("browser_run_code", r["mcps"]["playwright"]["tools"])
        self.assertNotIn("browser_file_upload", r["mcps"]["playwright"]["tools"])

    def test_failed_optional_tool_does_not_prevent_other_server_probe(self):
        case = test_capabilities.ProbeTests()
        case.setUp()
        r = case.registry
        r["roles"]["frontend"]["required_mcps"] = []
        r["roles"]["frontend"]["mcps"] = ["broken", "ui"]
        r["mcps"]["broken"] = r["mcps"]["ui"].copy()
        def call(method, params):
            if method == "initialize":
                return {}
            if method == "thread/start":
                return {"thread": {"id": "test"}}
            if method == "mcpServerStatus/list":
                return {"data": [{"name": name, "tools": {"list": {}}} for name in ("broken", "ui")]}
            if params["server"] == "broken":
                raise ProviderError("Optional server unavailable")
            return {"content": [], "isError": False}
        from council_runtime.probes import probe_role
        with patch("council_runtime.probes.codex_runtime_overrides", return_value=[]), patch("council_runtime.probes.CodexProbeSession") as session:
            session.return_value.__enter__.return_value.call.side_effect = call
            report = probe_role("frontend", r)
        self.assertFalse(report["mcps"][0]["invoked"])
        self.assertTrue(report["mcps"][1]["invoked"])
        self.assertEqual(report["required_failures"], [])


if __name__ == "__main__":
    unittest.main()
