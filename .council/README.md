# Council model providers

Council uses explicit provider models rather than the ambient Codex default:

- `codex_fast` runs `gpt-5.6-luna` at low reasoning effort for routine advisory work.
- `codex_default` runs `gpt-5.6-terra` at medium effort for the chair, security, architecture and implementation work.
- `codex_deep` runs `gpt-5.6-terra` at high effort for complex work.
- `codex_sol` runs `gpt-5.6-sol` at xhigh effort for critical reviews and decisions.

## Role capabilities

Edit `.council/roles.json` to assign skills and MCPs to each Council role. This is the authoritative runtime mapping. `skills` becomes the role's core skills and `mcps` its allowed MCPs. Every registered role must have an entry, and every named skill/MCP must exist in `registry.json`. Council fails early on an unknown or missing name.

`python council.py doctor` distinguishes logical expertise, readable installed skill instructions, command availability, and configured but unverified MCPs. Role prompts include resolved `SKILL.md` locations and require agents to read them. Missing local instructions are unavailable even if a directory exists.

To check an actual role's credential and tool runtime without a model call:

```bash
python council.py doctor --role frontend_engineer --probe
python council.py doctor --role security_engineer --probe --json
```

Probes use an eligible Codex provider from that role's pool, its MCP overrides, and Codex's native app-server credential handling. They report configured, assigned, discovered, and invoked counts separately. Only registry `probes` on a server explicitly marked `read_only` can invoke tools, and each probe tool must be assigned. Tool result bodies and credentials are not printed or saved. Interactive requests are denied. A failure reports the native error or timeout instead of treating model confidence as acceptance.

Placeholders remain explicitly unavailable and optional. Add `required_mcps` to a role only when every mission for that role needs those assigned services. A required placeholder or data-policy conflict fails before provider execution. Required services also need a successful live probe, and task reports retain that evidence. Missing optional services do not block unrelated work. Playwright and authenticated `gh` workflows remain valid local alternatives. Install `mcp[cli]` only when a workflow actually uses that launcher.

The Codex adapter inventories ambient MCP names before execution and disables unassigned servers and apps. The probe separately checks for callable tools outside the assignment and refuses tool calls if any leak is found. This is a runtime check, not hard isolation against shell access, configuration races, or every plugin mechanism. Use a dedicated managed profile/container where that boundary is required. Filesystem read-only mode does not restrict remote writes. See the [official Codex configuration reference](https://developers.openai.com/codex/config-reference/) for the underlying controls.

Reports show evidence counts instead of subjective confidence percentages. Completion describes execution, while the Chair's findings and recorded validation describe the outcome. Confidence fields remain in stored contracts for compatibility and bounded routing. Strictly read-only, non-visual specialist prompts select `slop.advisory.md` only when its recorded hash matches `slop.md`. Writers, visual roles, and the Chair use the full rules. Shared context uses compact JSON within the existing size bound.

Provider pools are ordered. Council tries the first eligible provider, then retries or falls back only when that provider fails. It does not silently change a completed advisory result to a more expensive model.

## Writer delivery and file handoff

Writer execution needs explicit approval (`--execute-writers`). The first approved writer creates one isolated checkout at `.council/worktrees/<run-id>/integration-workspace`, on branch `council/<run-id>/integration`, from committed main `HEAD`. Uncommitted and untracked main-checkout files are excluded. This includes uncommitted Council tooling. Commit intended inputs before starting a mission that needs them.

All writers in a run execute sequentially in that checkout, including writers placed in the same stage. Each writer sees earlier delivered changes. Subsequent specialists, QA, Chair control decisions and final Chair synthesis use the same cumulative checkout. Advisory stages before the first writer still inspect the main checkout. An OS file lock prevents two workers from executing the same run concurrently.

Before an approved Site writer starts, Council installs the checkout's existing lockfile with `npm ci --ignore-scripts --no-audit --no-fund`. Setup output is saved to `logs/checkout-setup.log`. Installation failures stop before provider execution. Read-only and mock runs do not install dependencies. Site builds still use the repository's content-generation pipeline before Astro validation.

Council uses a private Git index to capture staged, unstaged and new non-ignored files, plus deletions and binary changes. It compares these paths with the writer's `changed_files` and configured scope. Hidden/settings paths, credentials/key files, governance rules, symlink/submodule changes and generated dependency/build paths cannot be delivered by ordinary writers. Scope checks happen after execution. They are delivery gates, not hard filesystem isolation. Ignored outputs and writes outside the checkout are not captured. Use a managed sandbox/container when hard isolation is required.

A successful delivery creates a Council-owned commit on the isolated integration branch and records:

- `runs/<run-id>/artifacts/<task-id>/changes.patch`: a full-index, binary-capable patch.
- `runs/<run-id>/artifacts/<task-id>/manifest.json`: actual paths, statuses/modes, base/tree/commit IDs, patch SHA-256, and delivery errors.
- `runs/<run-id>/outputs/<task-id>.json`: the writer's result, validation claims, checkout/branch and captured delivery metadata.

These paths are under `.council/`. Manifests and patches have private file permissions. Downstream prompts carry artifact paths outside the shared-ledger truncation limit. Reports and terminal results show the checkout and artifact locations. Review the changed content and validation evidence alongside the writer's summary.

Empty deliveries, reported-path mismatches, scope violations, failed validation or no reported passing check fail the writer task and stop handoff. Validation commands are writer-reported, not automatically rerun or independently certified. The coordinator does not execute arbitrary model-supplied commands. Independent QA and Chair acceptance remain necessary. A writer's `complete` status means delivered, not accepted.

Writers must not commit or switch branches. Council owns integration commits. Failed/interrupted work is preserved, never reset or retried over partial edits. A clean paused run resumes in its existing checkout. Unrecorded edits or changed HEAD/branch block reuse. Inspect failed work and start a new run from a known base. Historical writer runs without a verified integration tree remain readable but cannot be synthesized again as verified deliveries.

Nothing is automatically merged or applied to your main checkout. Inspect the report's base/commit IDs, patch and branch before manual integration. `cleanup` lists the shared worktree once and still requires confirmation. Non-forced Git removal protects uncommitted edits. Findings and remaining issues are tracked in [ISSUES.md](ISSUES.md).

Generic `review` now uses test, security, and simplicity specialists. Explicit dependency and duplication review language routes to two-role `dependency_review` and `duplication_review` presets. This keeps broad audits available without paying for unrelated specialists by default.

## Routing and capability verification

The registry's optional `routing_keywords` lists describe each role's specialisms and synonyms. Edit these alongside its `purpose` in `registry.json`. Tool ownership still comes exclusively from `roles.json`. A keyword never grants a tool, changes a sandbox or authorises implementation.

Routing distinguishes the requested action from its subject. It normalises punctuation such as `UI/UX`, filters workflows against read-only intent and named tool ownership, then nominates up to six eligible candidates using role keywords. Laya receives role purposes, skills, assigned MCPs and writer presence. Configured tools remain runtime unverified. External and SDK routing use the same candidates and validation. Low scores or rejected selections fall back safely. The saved `routing_context` records candidates, matching keywords, required MCPs and rejected decisions.

Read-only visual reviews use `ui_review`: design and accessibility review followed by independent test engineering. Reference research retains `design_research`. Explicit implementation retains the frontend writer gate. Unsupported combinations report a coverage gap instead of enabling tools.

Implementation requests, including instructions to use a skill to fix code, require a writer stage. Mentioning later PR review does not make the implementation read-only. Explicit no-edit restrictions still take precedence.

MCP connection checks use `capability_check`, a probe-only preset covering Scout and Accessibility. It selects only owners of the requested MCPs. The coordinator runs the existing native probes, saves standard specialist evidence and synthesises their measured results without model calls. It does not launch a nested doctor inside a specialist sandbox. Verification does not modify global Codex configuration.

```bash
python council.py run 'Verify access to design MCPs for web/UI/UX' --preset auto --data-class public --plain
python council.py run 'Verify access to Inspo' --preset auto --data-class public --plain
```

Invocation, discovery and isolation are reported separately. Playwright discovery remains partial evidence until an independent safe browser interaction test runs. A denied runtime/temp directory produces unverified evidence and a coordinator-environment action. Sensitive-data classes and mock mode never contact MCPs. Normal coordinator runtime writes and network permissions must be available. These checks do not weaken the existing security boundaries.

All non-chair roles use the local `caveman` skill. It keeps required JSON contracts but asks for short, evidence-first findings with no repeated mission or preflight text. The Chair remains deliberately exempt so it can reconcile evidence and explain decisions.

## Live mission controls

New missions and follow-ups accept multiple paragraphs. Submit with a line containing only `.`. Ctrl-C cancels. Follow-ups already include previous Council findings, so there is no need to paste the earlier report.

Interactive runs now stop at a **Council group review** before any provider starts. Review the proposed specialists and model tiers, then approve, add, remove, or restaff pending specialists. An explicit user choice is applied directly at this pre-work gate.

While the live dashboard is running, use `a` to ask the Chair to add a specialist, `d` to paste a directive, `p` to pause after the active stage, or `x` to force-stop active providers. A Chair-approved addition receives the original mission plus completed distilled findings, never an in-progress transcript. Directives are routed to relevant remaining roles and always included for the final Chair synthesis. Force-stopped tasks are marked interrupted and requeued only when you resume.

When pasting a directive, type `scope` at the follow-up prompt to queue it as a next-sprint ticket. The current mission finishes unchanged, and the queue is included in its report.

Before a mission runs, Laya first makes bounded local choices among valid presets and each role's 2–6 eligible providers. It cannot introduce a role, preset, or provider. Policy validation remains authoritative and a low-confidence or unavailable Laya result falls through to the Agents SDK, then the deterministic role pool. The 35% threshold is above chance for the largest four-way provider choice and can be tuned in `policies.json`. The recorded staffing plan identifies the source. Eligible Codex tiers remain Luna/low, Terra/medium or high, and Sol/xhigh. The low-cost SDK staffer can escalate its own decision when Laya is unavailable.

## Context and sensitive data

Council bounds and redacts shared prompt context before every provider invocation. Agents are instructed not to recursively search Council logs, Codex settings, VCS metadata, dependencies, build output or caches unless the mission explicitly names them. This prevents generated transcripts from becoming new evidence.

For `confidential`, `secret`, and `customer_pii` missions, Council removes MCP access from the provider invocation. `secret` missions additionally accept only providers declared with local egress, even if a remote provider was accidentally configured to allow that class. This is a defence-in-depth boundary, not a replacement for a dedicated profile/container or correct data classification.

The test engineer uses Codex's `workspace-write` sandbox solely so test tools can create temporary files. It remains an advisory role with no write scope. Do not use it to approve source changes.

Browser QA uses the local Playwright testing skill plus a restricted, project-local Playwright MCP for test and accessibility roles. It records only checks that actually ran and labels a missing runtime as an environment limitation. Council also records each Codex result's configured sandbox, and Chair prompts require contradictory test evidence to be resolved in favor of the test engineer's execution evidence. See [Design tools](DESIGN_TOOLS.md) for assignments, setup, security limits and live verification.

`council_telemetry` is a read-only local skill available to the test and simplicity roles. It exposes existing reports, usage, and benchmarks without granting mutation authority.

Security and dependency roles now have read-only scanning and supply-chain skills. Scanner output is accepted only when its binary is available and actually ran. Laya is automatically used by the dispatcher for bounded routing and model staffing when its local server is ready. It is advisory, never an authority for security approval or implementation. Release engineering uses read-only GitHub CLI guidance and refuses to proceed without valid `gh` authentication.

## Benchmark a local advisory model

After registering and enabling a local Qwen provider, run the fixed sanitized corpus:

```bash
python council.py benchmark --provider qwen_local
```

To compare it with a configured Codex tier, opt in explicitly:

```bash
python council.py benchmark --provider qwen_local --baseline codex_fast
```

The result records contract validity, required-evidence coverage, mean latency, failure rate, and an API-equivalent cost only when the provider emits priced token usage. Evidence coverage is a reproducible proxy, not a substitute for human correctness review.

## Add a local Qwen model

Use the existing `ollama` adapter and place its provider id first in the relevant advisory role pool:

```json
"qwen_local": {
  "kind": "ollama",
  "enabled": true,
  "binary": "ollama",
  "model": "your-qwen-model-tag",
  "egress": "local",
  "data_classes": ["public", "internal"],
  "supports_write": false,
  "supports_output_schema": false,
  "mcp_enforcement": "none"
}
```

## Add another model CLI

For an Ajax-style or other model CLI, add an advisory-only `command` provider. `command` is an argument list, never a shell string. Council sends the specialist prompt on standard input and expects one contract-valid JSON object on standard output.

```json
"external_model": {
  "kind": "command",
  "enabled": true,
  "binary": "vendor-cli",
  "command": ["vendor-cli", "run", "--json"],
  "model": "vendor-model-id",
  "egress": "remote",
  "data_classes": ["public", "internal"],
  "supports_write": false,
  "supports_output_schema": false,
  "mcp_enforcement": "none"
}
```

Keep credentials in the CLI's environment or credential store, never in this registry. Command and Ollama adapters are advisory-only until a dedicated, sandboxed writer adapter is added.
