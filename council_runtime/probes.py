"""Exercise a role's MCPs through Codex's native credential and tool runtime."""
from __future__ import annotations

import json
import queue
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

from .config import ROOT
from .capabilities import mcp_configured, required_mcp_errors, skill_status
from .providers import ProviderError, codex_runtime_overrides, select_provider, staffing_providers, redact_prompt_text


class CodexProbeSession:
    def __init__(self, argv: list[str], cwd: Path, timeout: int):
        self.argv, self.cwd, self.timeout = argv, cwd, timeout

    def __enter__(self):
        self.deadline = time.monotonic() + self.timeout
        self.messages: queue.Queue = queue.Queue()
        self.counter = 0
        self.stderr = tempfile.TemporaryFile(mode="w+t", encoding="utf-8")
        try:
            self.proc = subprocess.Popen(self.argv, cwd=self.cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                         stderr=self.stderr, text=True)
        except BaseException:
            self.stderr.close()
            raise
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()
        return self

    def _read(self):
        try:
            for line in self.proc.stdout:
                try:
                    self.messages.put(json.loads(line))
                except json.JSONDecodeError:
                    continue
        finally:
            self.messages.put(None)

    def call(self, method: str, params: dict[str, Any]) -> dict[str, Any]:
        self.counter += 1
        self.proc.stdin.write(json.dumps({"id": self.counter, "method": method, "params": params}) + "\n")
        self.proc.stdin.flush()
        while True:
            remaining = self.deadline - time.monotonic()
            if remaining <= 0:
                raise ProviderError(f"Probe timed out during {method}")
            try:
                message = self.messages.get(timeout=remaining)
            except queue.Empty:
                raise ProviderError(f"Probe timed out during {method}") from None
            if message is None:
                self.stderr.seek(0)
                detail = redact_prompt_text(self.stderr.read(2000))
                raise ProviderError(f"Codex app-server exited during {method}: {detail}")
            if message.get("id") == self.counter and "method" not in message:
                if "error" in message:
                    raise ProviderError(redact_prompt_text(str(message["error"]))[:500])
                return message["result"]
            if "id" in message and "method" in message:
                # Probes never approve elicitation, authentication, or remote writes.
                self.proc.stdin.write(json.dumps({"id": message["id"], "error": {"code": -32601, "message": "Interactive requests are denied by Council probes"}}) + "\n")
                self.proc.stdin.flush()

    def __exit__(self, *exc):
        self.proc.stdin.close()
        self.proc.terminate()
        try:
            self.proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        self.reader.join(timeout=1)
        self.proc.stdout.close()
        self.stderr.close()


def probe_role(role_name: str, registry: dict[str, Any], provider: str | None = None,
               timeout: int = 45, cwd: Path = ROOT) -> dict[str, Any]:
    if timeout <= 0:
        raise ValueError("Probe timeout must be positive")
    role = registry["roles"][role_name]
    eligible = select_provider(role, registry, "internal", require_write=False)
    provider = provider or next((pid for pid in eligible if registry["providers"][pid]["kind"] == "codex"), None)
    eligible = list(dict.fromkeys(eligible + staffing_providers(role, registry, "internal", require_write=False)))
    if provider not in eligible or registry["providers"][provider]["kind"] != "codex":
        raise ProviderError("Role probes require an eligible Codex provider from the role's provider pool")
    report = {"role": role_name, "provider": provider, "skills": {}, "mcps": [], "isolation": "unverified",
              "isolation_detail": "No runtime inventory yet. This check does not establish a hard sandbox boundary",
              "required_failures": required_mcp_errors(role, registry, "internal")}
    report["skills"] = {sid: skill_status(sid, registry["skills"][sid]) for sid in role.get("core_skills", [])}
    for mid in role.get("mcps", []):
        configured = mcp_configured(registry["mcps"][mid])
        report["mcps"].append({"name": mid, "configured": configured, "assigned": True,
                               "discovered": False, "invoked": False, "calls": [],
                               "detail": "Not probed" if configured else "Unavailable: no concrete server configured"})
    cfg = registry["providers"][provider]
    try:
        overrides = codex_runtime_overrides(role, registry, cwd, cfg["binary"])
        with CodexProbeSession([cfg["binary"], "app-server", *overrides], cwd, timeout) as session:
            session.call("initialize", {"clientInfo": {"name": "council_probe", "version": "1"}, "capabilities": {"experimentalApi": True}})
            session.proc.stdin.write('{"method":"initialized"}\n')
            session.proc.stdin.flush()
            thread = session.call("thread/start", {"cwd": str(cwd), "approvalPolicy": "never", "sandbox": "read-only", "ephemeral": True})
            thread_id = thread["thread"]["id"]
            inventory = []
            cursor = None
            while True:
                page = session.call("mcpServerStatus/list", {"threadId": thread_id, "cursor": cursor})
                inventory.extend(page["data"])
                cursor = page.get("nextCursor")
                if not cursor:
                    break
            allowed = {mid for mid in role.get("mcps", []) if mcp_configured(registry["mcps"][mid])}
            leaks = [server["name"] for server in inventory if server.get("tools") and server["name"] not in allowed]
            for server in inventory:
                if server["name"] in allowed:
                    expected = set(registry["mcps"][server["name"]].get("tools", []))
                    if set(server.get("tools", {})) - expected:
                        leaks.append(server["name"] + " (unassigned tools)")
            report["isolation"] = "fail" if leaks else "pass"
            report["isolation_detail"] = "Callable tools outside assignment: " + ", ".join(leaks) if leaks else "No tools outside assignment in this runtime inventory. Shell and filesystem access remain separate boundaries"
            by_name = {server["name"]: server for server in inventory}
            for row in report["mcps"]:
                if not row["configured"]:
                    continue
                mid = row["name"]
                server = by_name.get(mid, {})
                tools = server.get("tools", {})
                row["auth"] = server.get("authStatus", "unknown")
                row["runtime"] = server.get("runtimeStatus")
                row["discovered"] = bool(tools) and set(registry["mcps"][mid].get("tools", [])) <= set(tools)
                row["detail"] = redact_prompt_text(str(server.get("toolsError") or "Expected tools not discovered"))[:500]
                if leaks or not row["discovered"]:
                    continue
                probes = registry["mcps"][mid].get("probes", [])
                row["detail"] = "Tools discovered. No explicit read-only probe configured"
                for probe in probes:
                    tool = probe["tool"]
                    if not registry["mcps"][mid].get("read_only") or tool not in registry["mcps"][mid].get("tools", []):
                        row["detail"] = "Probe refused: requires a read-only server and an assigned tool"
                        break
                    try:
                        result = session.call("mcpServer/tool/call", {"threadId": thread_id, "server": mid, "tool": tool, "arguments": probe.get("arguments", {})})
                    except ProviderError as exc:
                        row["detail"] = redact_prompt_text(str(exc))[:500]
                        row["calls"].append({"tool": tool, "passed": False})
                        break
                    passed = result.get("isError") is not True
                    row["calls"].append({"tool": tool, "passed": passed})
                    row["detail"] = "Read-only probe succeeded" if passed else f"{tool} returned an MCP error"
                    if not passed:
                        break
                row["invoked"] = bool(probes) and len(row["calls"]) == len(probes) and all(call["passed"] for call in row["calls"])
    except (OSError, ValueError, KeyError, subprocess.SubprocessError, ProviderError) as exc:
        report["error"] = redact_prompt_text(str(exc))[:500]
    for row in report["mcps"]:
        if row["name"] in role.get("required_mcps", []) and not row["invoked"]:
            report["required_failures"].append(f"Required MCP '{row['name']}' has no successful end-to-end probe")
    report["coverage"] = {"assigned": len(report["mcps"]), "configured": sum(row["configured"] for row in report["mcps"]),
                          "discovered": sum(row["discovered"] for row in report["mcps"]), "invoked": sum(row["invoked"] for row in report["mcps"])}
    return report


def probe_text(report: dict[str, Any]) -> str:
    lines = [f"Role: {report['role']}  Provider: {report['provider']}",
             "Capability | Configured | Assigned | Discovered | Invoked | Result"]
    for row in report["mcps"]:
        lines.append(" | ".join([row["name"], *("yes" if row[key] else "no" for key in ("configured", "assigned", "discovered", "invoked")), row["detail"]]))
        for call in row["calls"]:
            lines.append(f"  {call['tool']}: {'pass' if call['passed'] else 'fail'}")
    lines += ["Coverage: " + ", ".join(f"{key}={value}" for key, value in report["coverage"].items()),
              f"Isolation: {report['isolation']} - {report['isolation_detail']}"]
    if report.get("error"):
        lines.append("Probe error: " + report["error"])
    lines.extend(report["required_failures"])
    return "\n".join(lines)


def specialist_result(report: dict[str, Any], source: str) -> dict[str, Any]:
    """Translate measured probe states into the existing specialist contract."""
    evidence, risks, next_actions = [], [], []
    blocked = bool(report.get("error") or report.get("required_failures") or report["isolation"] != "pass")
    if report.get("error"):
        risks.append("Runtime probe incomplete: " + report["error"])
        next_actions.append(f"Run python council.py doctor --role {report['role']} --probe in a permitted coordinator environment. Do not widen the specialist sandbox or register global MCPs.")
    for row in report["mcps"]:
        if report.get("error"):
            state = "unverified"
        elif not row["configured"]:
            state = "unavailable: no concrete server"
            blocked = True
        elif row["invoked"]:
            state = "verified by read-only invocation"
        elif row["discovered"] and not row["calls"]:
            state = "discovered only, invocation not exercised"
            risks.append(row["name"] + ": invocation needs a separate safe interaction test")
        else:
            state = "not verified: " + row["detail"]
            blocked = True
        evidence.append({"type": "test", "claim": row["name"] + ": " + state, "source": source, "confidence": 100})
    evidence.append({"type": "test", "claim": "Role tool inventory isolation: " + report["isolation"], "source": source, "confidence": 100})
    if report["isolation"] != "pass":
        risks.append(report["isolation_detail"])
    return {"recommendation": "; ".join(item["claim"] for item in evidence), "evidence": evidence,
            "risks": risks, "confidence": 100, "assumptions": [], "blocking": blocked, "next_actions": next_actions}
