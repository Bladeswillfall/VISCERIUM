from __future__ import annotations

import unittest
from unittest.mock import patch

from council_runtime.laya import LayaError, _answer, recommend_preset, recommend_staffing
from council_runtime.routing import candidate_descriptions, heuristic, route


CONFIG = {"enabled": True, "minimum_confidence": 0.6}


class LayaTests(unittest.TestCase):
    def test_invalid_scores_are_rejected(self):
        for score in ('nan', float('inf'), -1, 1.1, 'invalid'):
            with self.subTest(score=score), self.assertRaises(LayaError):
                _answer({'answers': {'selected': {'choice': 'review', 'probabilities': {'review': score}}}}, 'selected', {'review'}, 0.35)

    def test_preset_selection_is_bounded_and_records_laya_source(self):
        registry = {
            "presets": {
                "feature": [[{"role": "builder"}]],
                "frontend": [[{"role": "designer"}]],
                "review": [[{"role": "reviewer"}]],
            }
        }
        response = {"answers": {"selected": {"choice": "frontend", "probabilities": {"frontend": 0.9}}}}
        with patch("council_runtime.laya._predict", return_value=response):
            decision = recommend_preset("Add a dashboard", candidate_descriptions("Add a dashboard", registry, "frontend")[0], CONFIG, heuristic("Add a dashboard"))
        self.assertEqual(decision["preset"], "frontend")
        self.assertEqual(decision["source"], "laya")

    def test_invalid_laya_choice_is_rejected(self):
        registry = {"presets": {"feature": [[]], "frontend": [[]]}}
        response = {"answers": {"selected": {"choice": "outside_pool", "probabilities": {"outside_pool": 1.0}}}}
        with patch("council_runtime.laya._predict", return_value=response):
            with self.assertRaises(LayaError):
                recommend_preset("Add a dashboard", candidate_descriptions("Add a dashboard", registry, "frontend")[0], CONFIG, heuristic("Add a dashboard"))

    def test_staffing_uses_only_the_approved_provider_candidates(self):
        candidates = [
            {"id": "T001", "role": "reviewer", "mode": "advisor", "providers": [{"id": "fast", "model": "luna", "reasoning": "low"}, {"id": "deep", "model": "terra", "reasoning": "high"}]},
            {"id": "CHAIR", "role": "chair", "mode": "chair", "providers": [{"id": "standard", "model": "terra", "reasoning": "medium"}, {"id": "deep", "model": "terra", "reasoning": "high"}]},
        ]
        response = {"answers": {
            "select_T001": {"choice": "fast", "probabilities": {"fast": 0.8}},
            "select_CHAIR": {"choice": "deep", "probabilities": {"deep": 0.9}},
        }}
        with patch("council_runtime.laya._predict", return_value=response):
            plan = recommend_staffing("Review a small change", candidates, CONFIG)
        self.assertEqual(plan, {"T001": "fast", "CHAIR": "deep"})

    def test_unavailable_laya_falls_back_to_existing_router(self):
        registry = {"presets": {"feature": [], "frontend": []}}
        policies = {"routing": {"external_router_env": "UNUSED_ROUTER", "agents_sdk": {"enabled": False}}, "laya": CONFIG}
        with patch("council_runtime.routing.recommend_preset", side_effect=LayaError("offline")):
            decision = route("Add a dashboard", registry, policies)
        self.assertEqual(decision["preset"], "frontend")
        self.assertEqual(decision["source"], "heuristic")
