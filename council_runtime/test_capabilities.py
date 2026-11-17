from __future__ import annotations

import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from council_runtime.capabilities import preflight_source, required_mcp_errors, skill_status
from council_runtime.config import apply_role_capabilities
from council_runtime.providers import ProviderError, _codex_overrides, build_prompt, codex_runtime_overrides, invoke
from council_runtime.probes import CodexProbeSession, probe_role
from council_runtime.cli import build_parser, cmd_doctor
from council_runtime.mission import render_report
from council_runtime.tui import _result_document


class CapabilityTests(unittest.TestCase):
    def test_missing_directory_empty_and_invalid_skill_are_unavailable(self):
        with tempfile.TemporaryDirectory() as temp, patch("council_runtime.capabilities.ROOT", Path(temp)), patch("council_runtime.capabilities.Path.home", return_value=Path(temp)):
            root = Path(temp)
            cfg = {"kind": "local", "path": "skill"}
            self.assertEqual(skill_status("missing", cfg)["status"], "unavailable")
            (root / "skill").mkdir()
            self.assertEqual(skill_status("missing", cfg)["status"], "unavailable")
            (root / "skill/SKILL.md").write_bytes(b"\xff")
            self.assertEqual(skill_status("missing", cfg)["status"], "unavailable")
            (root / "skill/SKILL.md").write_text("Instructions", encoding="utf-8")
            self.assertEqual(skill_status("missing", cfg)["status"], "installed")
            cfg["required_binaries"] = ["__missing_council_binary__"]
            self.assertEqual(skill_status("missing", cfg)["status"], "unavailable")

    def test_logical_expertise_is_distinct_from_installed_instructions(self):
        self.assertEqual(skill_status("testing", {"kind": "logical"})["status"], "logical")

    def test_prompt_resolves_skill_files_and_labels_placeholders(self):
        with tempfile.TemporaryDirectory() as temp:
            skill = Path(temp) / "SKILL.md"
            skill.write_text("Read this", encoding="utf-8")
            role = {"title": "Test", "purpose": "Test", "core_skills": ["local"], "mcps": ["browser"]}
            registry = {"skills": {"local": {"kind": "local", "path": str(skill)}}, "mcps": {"browser": {"kind": "placeholder"}}}
            prompt = build_prompt("test", role, registry, "Check configuration", [], "specialist")
        self.assertIn(str(skill), prompt)
        self.assertIn("Read all of", prompt)
        self.assertIn("browser: UNAVAILABLE", prompt)
        self.assertNotIn("host-defined", prompt)

    def test_advisory_digest_requires_matching_hash_and_read_only_nonvisual_work(self):
        with tempfile.TemporaryDirectory() as temp, patch("council_runtime.capabilities.ROOT", Path(temp)):
            root = Path(temp)
            (root / "slop.md").write_text("Full rules", encoding="utf-8")
            digest = hashlib.sha256((root / "slop.md").read_bytes()).hexdigest()
            (root / "slop.advisory.md").write_text(f"SHA-256 `{digest}`", encoding="utf-8")
            self.assertEqual(preflight_source("security", {}, "Review MCP credentials", "specialist"), str(root / "slop.advisory.md"))
            for name, role, task, contract in [("chair", {}, "Review MCP", "chair"), ("security", {}, "Review UI", "specialist"), ("test", {"execution_sandbox": "workspace-write"}, "Test MCP", "specialist"), ("writer", {}, "Fix MCP", "work")]:
                self.assertEqual(preflight_source(name, role, task, contract), str(root / "slop.md"))
            (root / "slop.md").write_text("Changed", encoding="utf-8")
            self.assertEqual(preflight_source("security", {}, "Review MCP", "specialist"), str(root / "slop.md"))

    def test_only_required_unavailable_mcps_block(self):
        registry = {"mcps": {"browser": {"kind": "placeholder"}, "ui": {"kind": "http", "url": "https://example.invalid/mcp"}}}
        self.assertEqual(required_mcp_errors({"mcps": ["browser"]}, registry, "internal"), [])
        self.assertTrue(required_mcp_errors({"mcps": ["browser"], "required_mcps": ["browser"]}, registry, "internal"))
        self.assertTrue(required_mcp_errors({"mcps": ["ui"], "required_mcps": ["ui"]}, registry, "secret"))
        data = {"roles": {"role": {}}, "skills": {}, "mcps": registry["mcps"]}
        with self.assertRaisesRegex(ValueError, "subset"):
            apply_role_capabilities(data, {"roles": {"role": {"skills": [], "mcps": [], "required_mcps": ["ui"]}}})

    def test_unknown_ambient_and_placeholder_servers_are_disabled(self):
        registry = {"mcps": {"ui": {"kind": "http", "url": "https://example.invalid/mcp", "tools": ["list"]}, "browser": {"kind": "placeholder"}}}
        args = _codex_overrides({"mcps": ["ui", "browser"]}, registry, ["foreign-server", "browser"])
        self.assertIn("mcp_servers.foreign-server.enabled=false", args)
        self.assertIn("mcp_servers.browser.enabled=false", args)
        self.assertIn("mcp_servers.ui.enabled=true", args)
        self.assertIn('mcp_servers.ui.enabled_tools=["list"]', args)
        self.assertIn("features.apps=false", args)
        with patch("council_runtime.providers.subprocess.run") as run:
            run.return_value.returncode = 1
            with self.assertRaisesRegex(ProviderError, "Refusing"):
                codex_runtime_overrides({}, registry, Path.cwd(), "codex")

    def test_native_probe_timeout_terminates_child(self):
        with CodexProbeSession([sys.executable, "-c", "import time\ntime.sleep(5)"], Path.cwd(), 0.05) as session:
            with self.assertRaisesRegex(ProviderError, "timed out"):
                session.call("initialize", {})
        self.assertIsNotNone(session.proc.poll())

    def test_failed_required_probe_prevents_provider_execution_and_retains_evidence(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            registry = {"providers": {"codex": {"kind": "codex"}}, "mcps": {"ui": {"kind": "http", "url": "https://example.invalid"}}}
            report = {"required_failures": ["No successful call"], "isolation": "pass"}
            with patch("council_runtime.probes.probe_role", return_value=report) as probe, patch("council_runtime.providers._run_codex_jsonl") as run:
                with self.assertRaisesRegex(ProviderError, "preflight failed"):
                    invoke("codex", "chair", {"mcps": ["ui"], "required_mcps": ["ui"]}, registry,
                           "prompt", root, root / "schema.json", "chair", 10,
                           capability_path=root / "capabilities.json")
                self.assertEqual(json.loads((root / "capabilities.json").read_text()), report)
                self.assertEqual((root / "capabilities.json").stat().st_mode & 0o777, 0o600)
                probe.assert_called_once_with("chair", registry, "codex", timeout=10, cwd=root)
                run.assert_not_called()

    def test_report_and_terminal_show_evidence_and_distinguish_completion_from_acceptance(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "outputs").mkdir()
            mission = {"run_id": "test", "task": "Check capabilities", "preset": "review", "data_class": "internal", "status": "complete",
                       "tasks": [{"id": "T001", "role": "test", "mode": "advisor", "status": "complete"}]}
            result = {"recommendation": "Measured", "confidence": 97, "evidence": [{"type": "measurement", "claim": "Invoked", "source": "native runtime"}]}
            (root / "mission.json").write_text(json.dumps(mission), encoding="utf-8")
            (root / "outputs/T001.json").write_text(json.dumps({"result": result}), encoding="utf-8")
            report = render_report(root)
            terminal = "\n".join(_result_document(root, 120))
            for output in (report, terminal):
                self.assertIn("Evidence: 1 claims, 1 test/measurement claims", output)
                self.assertNotIn("Confidence", output)
            self.assertIn("completion does not certify acceptance", report)
            self.assertIn("Acceptance requires validation evidence", terminal)

    def test_cli_returns_failure_for_unverified_configured_service(self):
        args = build_parser().parse_args(["doctor", "--role", "frontend_engineer", "--probe", "--json"])
        report = {"mcps": [{"configured": True, "invoked": False}], "required_failures": [], "isolation": "pass"}
        with patch("council_runtime.probes.probe_role", return_value=report), patch("sys.stdout", new_callable=io.StringIO):
            self.assertEqual(cmd_doctor(args), 1)
            report["mcps"][0]["configured"] = False
            self.assertEqual(cmd_doctor(args), 0)


class ProbeTests(unittest.TestCase):
    def setUp(self):
        self.registry = {
            "providers": {"codex": {"kind": "codex", "enabled": True, "binary": sys.executable, "data_classes": ["internal"]}},
            "roles": {"frontend": {"provider_pool": ["codex"], "mcps": ["ui", "browser"], "required_mcps": ["ui"]}},
            "skills": {},
            "mcps": {"ui": {"kind": "http", "url": "https://example.invalid/mcp", "read_only": True, "tools": ["list"], "probes": [{"tool": "list", "arguments": {}}]}, "browser": {"kind": "placeholder"}},
        }

    def probe(self, inventory, tool_result=None):
        self.calls = []
        def rpc(method, params):
            self.calls.append((method, params))
            if method == "initialize":
                return {}
            if method == "thread/start":
                return {"thread": {"id": "thread"}}
            if method == "mcpServerStatus/list":
                return {"data": inventory}
            return tool_result or {"content": [], "isError": False}
        with patch("council_runtime.probes.codex_runtime_overrides", return_value=[]), patch("council_runtime.probes.CodexProbeSession") as session:
            session.return_value.__enter__.return_value.call.side_effect = rpc
            return probe_role("frontend", self.registry)

    def test_discovery_and_invocation_are_separate_and_optional_placeholder_is_not_blocking(self):
        report = self.probe([{"name": "ui", "tools": {"list": {}}, "authStatus": "notLoggedIn"}])
        self.assertEqual(report["coverage"], {"assigned": 2, "configured": 1, "discovered": 1, "invoked": 1})
        self.assertEqual(report["required_failures"], [])
        self.assertEqual(report["isolation"], "pass")

    def test_remote_error_does_not_count_as_successful_invocation(self):
        report = self.probe([{"name": "ui", "tools": {"list": {}}}], {"content": [], "isError": True})
        self.assertEqual(report["coverage"]["discovered"], 1)
        self.assertEqual(report["coverage"]["invoked"], 0)
        self.assertTrue(report["required_failures"])

    def test_leaked_server_or_tool_prevents_all_invocations(self):
        for inventory in ([{"name": "ui", "tools": {"list": {}}}, {"name": "foreign", "tools": {"write": {}}}], [{"name": "ui", "tools": {"list": {}, "write": {}}}]):
            report = self.probe(inventory)
            self.assertEqual(report["isolation"], "fail")
            self.assertNotIn("mcpServer/tool/call", [method for method, _ in self.calls])

    def test_missing_tools_and_unsafe_probes_never_invoke(self):
        self.assertEqual(self.probe([])["coverage"]["invoked"], 0)
        self.registry["mcps"]["ui"]["read_only"] = False
        report = self.probe([{"name": "ui", "tools": {"list": {}}}])
        self.assertEqual(report["coverage"]["invoked"], 0)
        self.assertNotIn("mcpServer/tool/call", [method for method, _ in self.calls])


if __name__ == "__main__":
    unittest.main()
