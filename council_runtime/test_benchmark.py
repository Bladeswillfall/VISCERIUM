from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from council_runtime.benchmark import load_corpus, run_benchmark
from council_runtime.config import registry


class BenchmarkTests(unittest.TestCase):
    def test_local_mock_benchmark_persists_a_structured_result(self):
        with tempfile.TemporaryDirectory() as temp:
            corpus = Path(temp) / "corpus.json"
            corpus.write_text(json.dumps({
                "data_class": "internal",
                "cases": [{
                    "id": "mock", "role": "scout", "task": "Read-only test.",
                    "required_evidence": ["mock recommendation"],
                }],
            }), encoding="utf-8")
            result = run_benchmark(registry(), "mock", corpus, 10)
        self.assertEqual(result["schema_valid_rate"], 1)
        self.assertEqual(result["mean_evidence_coverage"], 1)

    def test_corpus_requires_evidence_markers(self):
        with tempfile.TemporaryDirectory() as temp:
            corpus = Path(temp) / "corpus.json"
            corpus.write_text('{"cases":[{"id":"x","role":"scout","task":"x"}]}', encoding="utf-8")
            with self.assertRaises(ValueError):
                load_corpus(corpus)
