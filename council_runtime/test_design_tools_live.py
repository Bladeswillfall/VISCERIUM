"""Opt-in native MCP checks: HERDR_DESIGN_LIVE=1 python -m unittest council_runtime.test_design_tools_live."""
from __future__ import annotations

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import copy
import json
import os
import re
import threading
import unittest

from council_runtime.config import ROOT, registry
from council_runtime.probes import CodexProbeSession
from council_runtime.providers import ProviderError, codex_runtime_overrides


def result_text(result):
    return "\n".join(part.get("text", "") for part in result.get("content", []))


@unittest.skipUnless(os.environ.get("HERDR_DESIGN_LIVE") == "1", "Opt-in live network/browser test")
class DesignToolsLiveTests(unittest.TestCase):
    @contextmanager
    def runtime(self, role_name, config=None):
        config = config or registry()
        args = codex_runtime_overrides(config["roles"][role_name], config, ROOT, "codex")
        with CodexProbeSession(["codex", "app-server", *args], ROOT, 90) as session:
            session.call("initialize", {"clientInfo": {"name": "herdr_design_smoke", "version": "1"}, "capabilities": {"experimentalApi": True}})
            session.proc.stdin.write('{"method":"initialized"}\n')
            session.proc.stdin.flush()
            thread_id = session.call("thread/start", {"cwd": str(ROOT), "approvalPolicy": "never", "sandbox": "read-only", "ephemeral": True})["thread"]["id"]
            inventory, cursor = [], None
            while True:
                page = session.call("mcpServerStatus/list", {"threadId": thread_id, "cursor": cursor})
                inventory.extend(page["data"])
                cursor = page.get("nextCursor")
                if not cursor:
                    break
            expected = set(config["roles"][role_name]["mcps"])
            for server in inventory:
                if server.get("tools"):
                    self.assertIn(server["name"], expected)
                    self.assertLessEqual(set(server["tools"]), set(config["mcps"][server["name"]]["tools"]))
            yield session, thread_id, inventory

    def call(self, runtime, server, tool, arguments):
        session, thread_id, _ = runtime
        return session.call("mcpServer/tool/call", {"threadId": thread_id, "server": server, "tool": tool, "arguments": arguments})

    def test_research_returns_actual_sources(self):
        with self.runtime("scout") as runtime:
            for server, tool, arguments in [
                ("inspo", "search_screens", {"query": "editorial", "limit": 2}),
                ("awwwards", "search_sites", {"award": "sotd", "count": 2, "responseMode": "compact"}),
            ]:
                result = self.call(runtime, server, tool, arguments)
                self.assertIsNot(result.get("isError"), True, result_text(result)[:500])
                text = result_text(result)
                self.assertRegex(text, r"https?://")
                if server == "inspo":
                    rows = json.loads(text)["results"]
                    self.assertTrue(rows)
                    detail = self.call(runtime, "inspo", "get_screen", {"slug": rows[0]["slug"]})
                    self.assertIsNot(detail.get("isError"), True, result_text(detail)[:500])
                    self.assertRegex(result_text(detail), r"https?://")
                print(server + " real lookup: " + text[:5000], flush=True)

    def test_unassigned_role_has_no_tools_and_cannot_call_research(self):
        with self.runtime("architect") as runtime:
            self.assertFalse(any(server.get("tools") for server in runtime[2]))
            try:
                result = self.call(runtime, "inspo", "search_screens", {"query": "editorial"})
            except ProviderError:
                return
            self.assertTrue(result.get("isError"), "Unassigned research call was accepted")

    def test_unavailable_optional_server_preserves_working_research(self):
        config = copy.deepcopy(registry())
        config["mcps"]["awwwards"]["args"] = ["--herdr-intentionally-invalid-option"]
        with self.runtime("scout", config) as runtime:
            by_name = {server["name"]: server for server in runtime[2]}
            self.assertFalse(by_name.get("awwwards", {}).get("tools"))
            self.assertTrue(by_name["inspo"]["tools"])
            result = self.call(runtime, "inspo", "search_screens", {"query": "navigation", "limit": 1})
            self.assertIsNot(result.get("isError"), True, result_text(result)[:500])
            self.assertRegex(result_text(result), r"https?://")

    def test_qa_browser_interaction_screenshots_and_origin_restriction(self):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write(b'<!doctype html><html lang="en"><title>HERDR QA fixture</title><meta name="viewport" content="width=device-width"><main><h1>HERDR QA fixture</h1><button aria-expanded="false" onclick="this.setAttribute(\'aria-expanded\',this.getAttribute(\'aria-expanded\')===\'false\')">Menu</button><p>Local interaction verification.</p></main></html>')

            def log_message(self, *args):
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with self.runtime("test_engineer") as runtime:
                url = f"http://127.0.0.1:{server.server_port}/"
                result = self.call(runtime, "playwright", "browser_navigate", {"url": url})
                self.assertIsNot(result.get("isError"), True, result_text(result)[:1500])
                self.assertIn("HERDR QA fixture", result_text(result))
                for width, height in [(1280, 800), (390, 844)]:
                    result = self.call(runtime, "playwright", "browser_resize", {"width": width, "height": height})
                    self.assertIsNot(result.get("isError"), True, result_text(result)[:500])
                    snapshot = self.call(runtime, "playwright", "browser_snapshot", {})
                    self.assertIn("Menu", result_text(snapshot))
                    ref = re.search(r'button "Menu".*?\[ref=([^\]]+)\]', result_text(snapshot))
                    self.assertIsNotNone(ref, result_text(snapshot)[:1000])
                    result = self.call(runtime, "playwright", "browser_click", {"element": "Menu", "target": ref[1]})
                    self.assertIsNot(result.get("isError"), True, result_text(result)[:1000])
                    if width == 1280:
                        snapshot = self.call(runtime, "playwright", "browser_snapshot", {})
                        self.assertIn("expanded", result_text(snapshot))
                    result = self.call(runtime, "playwright", "browser_take_screenshot", {"filename": f".council/browser-artifacts/herdr-qa-{width}.png"})
                    self.assertIsNot(result.get("isError"), True, result_text(result)[:1000])
                result = self.call(runtime, "playwright", "browser_press_key", {"key": "Tab"})
                self.assertIsNot(result.get("isError"), True, result_text(result)[:1000])
                try:
                    result = self.call(runtime, "playwright", "browser_evaluate", {"function": "() => 1"})
                except ProviderError:
                    pass
                else:
                    self.assertTrue(result.get("isError"), "Unassigned browser evaluation was accepted")
                result = self.call(runtime, "playwright", "browser_navigate", {"url": "https://example.com"})
                self.assertTrue(result.get("isError"), "External navigation was not blocked")
                self.call(runtime, "playwright", "browser_close", {})
                print("QA localhost fixture: desktop/mobile screenshots, menu clicks, keyboard action, external request blocked", flush=True)
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=2)


if __name__ == "__main__":
    unittest.main()
