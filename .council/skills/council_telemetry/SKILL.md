---
name: council_telemetry
description: Read Council assignment, outcome, latency, retry, token, and benchmark evidence without changing a run.
---

# Council telemetry

Use read-only Council surfaces only:

- `python council.py report <run-id>` for assignments and results.
- `python council.py usage <run-id>` for token and API-equivalent measurements.
- `python council.py benchmark --provider <local-provider> --baseline codex_fast` for a fixed provider comparison.

Report observed data and missing measurements. Do not alter runs, registry settings, or telemetry files.
