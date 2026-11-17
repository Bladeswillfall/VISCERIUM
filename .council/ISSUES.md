# Council issue and fix log

## 2026-10-16: writer workflow and Chair handoff

This change covers file editing, content creation, artifact capture, cumulative writer delivery, QA and Chair access. Implementation took place in an isolated worktree. Unrelated main-checkout work was preserved.

### W001: repository paths missing from writer scopes (fixed)

The registry granted generic `src/**`, `app/**` and `services/**` scopes instead of this repository's `Site/`, `Services/`, `Tools/` and authored `Vault/` paths. Two retained writer runs (`20261005-113233-b8dd` and `20261005-142418-44e5`) returned empty changed-file lists and were nevertheless marked complete.

Writer scopes now name the actual application, API, tool, content and documentation paths. Delivery checks enforce scope against Git's actual changed paths. Hidden/settings paths, private keys, governance files and symlink/submodule mutations are excluded from ordinary writer delivery. This check runs after execution and does not provide hard filesystem isolation.

### W002: unverified file claims and missing artifacts (fixed)

Structured writer JSON previously supplied the only changed-file list. Council now captures staged, unstaged, new, deleted and binary files using a private Git index, records a binary-capable patch and SHA-256 manifest, and creates a delivery commit on the isolated branch. Reported file lists must match reality. Interrupted provider work is captured where possible and retained as failed work, not delivery.

### W003: QA and Chair inspected the wrong checkout (fixed)

Reviewers and Chair previously ran in the main checkout, which excluded the writer's edits. After the first writer starts, downstream specialists, QA, Chair control decisions and final synthesis use the cumulative integration checkout. Artifact pointers remain available even when shared JSON context is truncated. Source mutations by advisory roles block handoff. Ignored test outputs are not treated as delivered source changes.

### W004: later writers lost earlier changes (fixed)

Every writer previously started independently at main `HEAD`. Writers now serialize in one isolated run checkout, each starting from the preceding Council-owned delivery commit. An OS lock rejects duplicate workers for the same run. Main branches and uncommitted files are not merged, copied or reset.

### W005: valid JSON incorrectly meant implementation complete (fixed)

No-op, scope-violating, mismatched and unvalidated deliveries now fail and stop downstream work. At least one reported passing check and no reported failed checks are required. Validation remains self-reported until independently checked by QA. Writer/provider failures are not retried over partial edits. Failed runs remain failed on resume. Clean paused runs reuse their existing checkout. Dirty or changed-branch/HEAD reuse is refused. Legacy writer runs without a verified checkout cannot be recertified by another synthesis.

### Verification

Verified on 2026-10-18: `python -B -m unittest discover -s council_runtime -p 'test_*.py'` passed all 70 tests.

Temporary real Git repositories exercise creation/update/deletion, binary patch replay, staged versus unstaged changes, cumulative writers in the same or later stages, reviewer/Chair checkout visibility, unchanged dirty main inputs, scope and symlink failures, no-op/mismatched/unvalidated output, partial failures, branch/commit tampering, duplicate-worker exclusion, approval and resume gates, and deduplicated cleanup. Provider responses are deterministic fixtures. This proves coordinator functionality, not live-model quality.

The mock CLI self-test also passed: [run 20261018-211845-e7de](runs/20261018-211845-e7de/report.md). No paid provider or live MCP was invoked by that smoke test.

The final audit covers rules compliance, protected paths and data preservation, truthful evidence and validation labels, actual artifact delivery, and existing terminal/report behavior. No website or visual interface design was changed.

## Remaining issues

- S001: Prior Council review reproduced incomplete redaction of `Authorization: Bearer <synthetic-token>` in `providers.py`. Do not place credentials in mission text. This separate security fix remains open.
- E001: Nested specialist MCP probes can fail when Codex runtime/home writes are denied, even though normal-runtime probes pass. Report the environment failure without claiming a service regression or authentication success.
- O001: Prior review used expensive staffing and persisted progress at stage boundaries. These writer fixes do not tune model choice or make advisory results persist while other stage members are still running.
- B001: Post-write scope checks do not prevent external/ignored-file writes or secure shared Git metadata. Writer validation claims are not independently verified. Use managed process isolation for hard boundaries and independent QA for acceptance.
