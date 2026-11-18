from __future__ import annotations

import os
import sys
import types
import unittest
from unittest.mock import patch

from council_runtime.agents_sdk_router import route_task, staff_tasks
from council_runtime.routing import route


class _Agent:
    instances = []

    def __init__(self, **kwargs):
        self.kwargs = kwargs
        self.instances.append(self)


class _ModelSettings:
    def __init__(self, **kwargs):
        self.kwargs = kwargs


class _Runner:
    request = None
    output = '{"preset":"feature","reason":"small change","risk":"low","suggested_data_class":"internal"}'

    @staticmethod
    def run_sync(agent, task, max_turns):
        _Runner.request = task
        return types.SimpleNamespace(final_output=_Runner.output)


class AgentsSDKRouterTests(unittest.TestCase):
    def test_sdk_router_uses_low_cost_router_and_validates_output(self):
        _Agent.instances = []
        _Runner.output = '{"preset":"feature","reason":"small change","risk":"low","suggested_data_class":"internal"}'
        fake_agents = types.SimpleNamespace(Agent=_Agent, ModelSettings=_ModelSettings, Runner=_Runner)
        config = {"router_model": "cheap", "router_reasoning": "low", "escalation_model": "review", "escalation_reasoning": "high"}
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test"}), patch.dict(sys.modules, {"agents": fake_agents}):
            decision = route_task("Add a small command", {"feature": "Implement a bounded change"}, config)
        self.assertEqual(decision["preset"], "feature")
        self.assertIn("Implement a bounded change", _Runner.request)
        self.assertEqual(_Agent.instances[0].kwargs["model"], "review")
        self.assertEqual(_Agent.instances[1].kwargs["model"], "cheap")
        self.assertEqual(_Agent.instances[1].kwargs["handoffs"], [_Agent.instances[0]])

    def test_sdk_staffing_rejects_providers_outside_task_pool(self):
        _Agent.instances = []
        _Runner.output = '{"assignments":[{"id":"T001","provider":"fast"},{"id":"CHAIR","provider":"deep"}]}'
        candidates = [
            {"id": "T001", "providers": [{"id": "fast"}, {"id": "standard"}]},
            {"id": "CHAIR", "providers": [{"id": "standard"}, {"id": "deep"}]},
        ]
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test"}), patch.dict(sys.modules, {"agents": types.SimpleNamespace(Agent=_Agent, ModelSettings=_ModelSettings, Runner=_Runner)}):
            plan = staff_tasks("Review a change", candidates, {"model": "cheap", "reasoning": "low"})
        self.assertEqual(plan, {"T001": "fast", "CHAIR": "deep"})
        self.assertEqual(_Agent.instances[1].kwargs["model"], "cheap")

    def test_missing_sdk_credentials_falls_back_to_heuristic(self):
        registry = {"presets": {"feature": [], "frontend": []}}
        policies = {"routing": {"external_router_env": "UNUSED_ROUTER", "agents_sdk": {"enabled": True}}}
        with patch.dict(os.environ, {}, clear=True):
            decision = route("Add a dashboard", registry, policies)
        self.assertEqual(decision["preset"], "frontend")

    def test_narrow_review_terms_select_the_smallest_specialist_preset(self):
        registry = {"presets": {"review": [], "dependency_review": [], "duplication_review": []}}
        policies = {"routing": {"external_router_env": "UNUSED_ROUTER", "agents_sdk": {"enabled": False}}}
        self.assertEqual(route("Run a dependency review", registry, policies)["preset"], "dependency_review")
        self.assertEqual(route("Run a duplication review", registry, policies)["preset"], "duplication_review")

    def test_secret_classification_never_calls_external_or_sdk_routing(self):
        registry = {"presets": {"feature": [], "frontend": []}}
        policies = {"routing": {"external_router_env": "ROUTER", "agents_sdk": {"enabled": True}}, "laya": {"enabled": True}}
        with patch.dict(os.environ, {"ROUTER": "not-a-real-command"}):
            with patch("council_runtime.routing.recommend_preset") as laya, patch("council_runtime.routing.route_task") as sdk:
                decision = route("Add a dashboard", registry, policies, data_class="secret")
        self.assertEqual(decision["source"], "local_heuristic")
        laya.assert_not_called()
        sdk.assert_not_called()
