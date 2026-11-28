# HERDR design tools

The local HERDR implementation is `council.py` and `council_runtime/`. There is no separately named HERDR service or root CLAUDE.md/SKILLS.md in this checkout. AGENTS.md, slop.md, the Council skill, registry, policies and roles are the applicable instructions. Existing application and Obsidian changes were present before this task and were preserved.

## shadcn lint skill (2026-11-28)

Council exposes `shadcn_lint` through [the local skill](skills/shadcn-lint/SKILL.md). Its six rule families guide component ownership, tokens and styling review when building or reviewing Site UI. [Upstream references](skills/shadcn-lint/references/upstream.md) pin shadcn-ui/lint commit `529de36e185297a46ed5ef7049eb2965272d102e` (`@shadcn/lint` 0.2.5, MIT), including setup, rule semantics and coverage limits. This is locally authored guidance. No upstream executable is installed.

Assignments in `roles.json` cover Chair, Architect, UI Design Engineer, Frontend Engineer, Editorial Designer, Fullstack Engineer, Test Engineer, Accessibility Consultant and Dependency Specialist. Existing role scopes, MCPs, providers, sandboxes, presets and writer gates still apply. The current Astro/Starlight Site uses native CSS without Tailwind v4, so specialists use manual review and label it accordingly. Upstream recognizes `class:list` in shared JSX tests, but full `.astro` coverage is unverified and plain CSS declarations are outside its rules. Scoped Astro styles, dynamic positioning, data colors and justified bespoke geometry remain valid.

Executable lint is conditional on a compatible target and installed tooling. Future installation/configuration needs a scoped implementation task. Upstream setup leaves rule choices to the user. Reviewers cannot install dependencies, enable example rules or apply autofixes through this skill. No Site packages, styles, components or lint configuration changed.

Verification: `python -B -m unittest council_runtime.test_role_capabilities council_runtime.test_design_toolkit council_runtime.test_capabilities` passed 28 tests. These check skill discovery and prompt wiring across assigned and unassigned roles alongside existing routing, writer/QA and capability tests. The bundled skill validator could not run because PyYAML is absent in both default and Council Python environments. Separate local checks cover this skill's simple frontmatter, reference links and configuration scope. No live model mission, shadcn lint execution, Site build or browser audit ran for this instruction-only change.

Final audit reread all 1,598 lines of `slop.md` and checked each point against this change. No visual surface or interactive control changed. The skill retains repository design precedence, bespoke styling, independent accessibility/browser evidence and honest reporting of checks that ran.

Council loads the assignments on its next invocation. Writer checkouts start from committed `HEAD`, so commit the reviewed skill/configuration/test changes before expecting a new isolated writer to inherit them. Existing running providers and saved worktrees do not reload these files automatically. Rollback removes the `shadcn_lint` registry entry and nine assignments, this section, the skill directory and its test changes. No application migration is needed.

## Optional UI SDK capability (2026-11-27)

The official [UI SDK skill](https://github.com/vercel-labs/ui/tree/655c279a07aea370fc2890d3ba564070f204ce4a/packages/core/skills/ui-sdk) is installed once at `.agents/skills/ui-sdk/`, with its eight reference files and Apache-2.0 license. Its [provenance manifest](../.agents/skills/ui-sdk/PROVENANCE.json) records the source commit and SHA-256 for each installed file. This pins guidance, not a runtime package version. UI SDK's [introduction](https://ui-sdk.dev/docs/core/changelog/introducing-ui-sdk) describes its behaviours and beta status.

Council exposes `ui_sdk` through [the local policy](skills/ui-sdk/SKILL.md), which links to that upstream copy. `AGENTS.md` requires the policy before upstream use even when the provider discovers `.agents/skills/ui-sdk` directly. Repository rules and user constraints override upstream automatic installation, framework adapters, global default styles and mandatory agent-ready setup. The existing UI Skills MCP catalogue is a separate capability and is unchanged.

Assignments are in `roles.json`: Chair, Architect, UI Design Engineer, Editorial Designer, Frontend Engineer, Fullstack Engineer, Accessibility Consultant, Test Engineer, Performance Engineer and Dependency Specialist. The policy maps design, engineering and independent review duties onto these existing members. Titles, purposes, write scopes, sandboxes, provider pools, MCP assignments, presets and approval gates retain their existing values.

For this upgrade, no `@ui-sdk/*` runtime package is installed and no production component or migration is changed. Future adoption evaluates native HTML/CSS and existing components first, permits only core/web packages within Astro/Starlight, preserves bespoke styling and progressive enhancement, and uses existing Playwright, Axe, Astro/build and performance checks. WebMCP and public-facing agent controls require explicit approval.

Upstream's official rolling installer is `npx skills@latest add vercel-labs/ui --skill ui-sdk`. This installation used Codex's skill-installer with `--repo vercel-labs/ui --ref 655c279a07aea370fc2890d3ba564070f204ce4a --path packages/core/skills/ui-sdk --dest .agents/skills --method download` to select a reproducible source without adding a CLI dependency or global skill copies. The existing `skills-lock.json` entries are untouched because this installer records provenance separately.

Verification: `python3 -m unittest council_runtime.test_role_capabilities council_runtime.test_design_toolkit council_runtime.test_capabilities` passed 27 tests. Tests resolve the policy and upstream references and generate prompts for all ten assigned members, alongside existing role, routing, writer/QA, MCP and preflight checks. This proves local discovery and prompt wiring. No live model mission or SDK browser implementation was exercised. Application build, Axe, browser and performance runs belong to future implementation acceptance.

The CLI roster also resolves `ui_sdk`. Installed checksums and local policy/reference links passed verification. Comparison with pre-edit snapshots confirmed that registry settings changed only by the new skill entry and role assignments only by adding `ui_sdk`. All 983 pre-existing dirty/untracked files matched their saved hashes. The final audit reread all 1,598 lines of `slop.md` and checked each point against this instruction-only change. No visual surface or interactive control was changed.

Rollout: configuration is read on the next Council invocation, and host skill discovery is available on the next turn. Existing saved missions retain their existing staffing. Isolated writer checkouts start from committed `HEAD`, so these inputs must be committed through the normal review process before a new writer checkout can inherit them. Existing worktrees were not patched. Do not assume an already-running provider has reloaded the policy.

Rollback: remove only `ui_sdk` assignments and its registry entry, the UI SDK paragraph in `AGENTS.md`, this section and the two new UI SDK directories, and revert the UI SDK test changes. Retain all previous capabilities and unrelated local edits. No data migration or runtime rollback is needed. Updating the pinned upstream skill requires reviewing its defaults and refreshing the provenance manifest and discovery checks.

## Architecture and allocation

`registry.json` defines 24 roles, provider pools, capabilities and staged presets. `roles.json` is the authoritative per-role skill/MCP assignment. Skills resolve through the existing local resolver. Stages pass structured evidence through the predecessor ledger, then Chair reconciles it in the final report. Writer approval, isolated delivery and no automatic merge remain in force.

| Role | Added capability | Responsibility |
| --- | --- | --- |
| scout | Inspo HTTP, Awwwards stdio, design_research | Public reference research and cited observations |
| ui_design_engineer | frontend_design | Evaluate research against VISCERIUM and rank proposals |
| frontend_engineer | frontend_design | Implement only authorised, bounded changes |
| editorial_designer | frontend_design | Apply the same direction to authorised editorial work |
| test_engineer | Playwright stdio, ui_review | Browser evidence and independent UI QA |
| accessibility_consultant | Playwright stdio, ui_review, browser_testing | Accessibility/responsive review |
| chair | Updated jurisdiction, no research MCP | Delegate, reconcile shortlist and distinguish proposals from delivery |

All other assignments are unchanged. Existing browser/Figma/etc. placeholders remain explicitly unavailable. The new Playwright assignment does not activate that broad browser placeholder for other roles. Existing UI Skills HTTP access is preserved.

The `design_research` preset runs scout, UI design engineer and accessibility consultant sequentially, then Chair. It contains no writer. Automatic routing recognises design-reference research before the editorial/frontend implementation routes, including recommendation-only requests. Explicit implementation requests retain the frontend preset and its writer approval gate. Use an explicit preset if a natural-language brief is ambiguous.

```bash
python council.py run 'Research five real-world examples of refined navigation, editorial typography and subtle UI motion suitable for VISCERIUM. Compare them, identify useful patterns and recommend improvements. Do not modify the website.' --preset design_research --data-class public --plain
```

For implementation, the existing frontend preset does research/context first, design/accessibility evaluation second, an approved writer third, and independent QA last. A research mission produces proposals only. No website code was changed by this integration task.

## Candidate evaluation and cost

Reviewed public documentation and package metadata on 2026-11-17.

| Candidate | Decision, dependencies and limitations |
| --- | --- |
| [Inspo](https://github.com/Nutlope/inspo) | Installed as free unauthenticated hosted HTTP at https://inspomcp.dev/api/mcp. MIT server, no local dependencies. Production references include desktop/mobile captures, palettes and fonts. Hosted limit: 120 requests/minute per IP per warm instance, 256 KB request bodies. Catalogue/results are mutable and not version-pinned. Local lexical search needs no key, optional Together embeddings would involve external credentials/cost and are not configured. Upstream says hosted logs tool name/success/duration, not query/IP. |
| [Awwwards](https://github.com/slamsmart/Awwards-mcp) | Installed locally as awwwards-mcp 1.20.0, MIT, Node >=22.13. Installed Node is 24.21.0. The supplied fork documents 1.0.0, while npm points to [INSANE0777/Awwwards-mcp](https://github.com/INSANE0777/Awwwards-mcp). Reviewed the published package, not just the older fork. Runtime dependencies are MCP server SDK and Zod. Research allowlist excludes build, capture, recording, indexing and all other tools. No optional capture dependencies or ffmpeg-static installed. A daily upstream version notice remains possible, self-update is disabled. Requests are rate-limited to 1/sec and locally cached. A cold/partial local index may give no matches, as observed for editorial. A SOTD filter returned real results. References/media retain third-party rights and upstream describes personal, non-commercial inspiration use. |
| [Godly](https://github.com/noahchalifour/godly-mcp-server) | Not installed: overlaps the two working research sources. MIT, Node >=18.17, no API key. Requires clone/install/build. Upstream lists roughly 40 recent website Markdown records, about 830 apps, one-hour index caching and sensitivity to site/parser changes. |
| [Made Good Designs](https://github.com/Kelkotome/mgd-inspiration-mcp) | Not installed: optional branding coverage does not justify another service yet. Public endpoint is free, read-only and keyless. It logs query, IP, time and user agent. No numeric public quota or explicit source license established in reviewed README. OAuth personal boards and their write tools are excluded. |
| [Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Reused the installed local edition at .agents/skills/frontend-design. Apache-2.0 terms included locally, provenance already recorded in skills-lock.json. Focused Council guidance links it and adds scope/delegation/output requirements. No reinstall or upstream overwrite. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Reused installed 4.6.0 review guidance, upstream Apache-2.0. Only audit criteria are referenced by a local read-only skill. No live editing, CLI execution, hooks, launcher, autonomous agents or repair modes enabled. No claim that its full detector/audit command ran. |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | Installed @playwright/mcp 0.0.85, Apache-2.0. Published package accepts Node >=18, current README requires >=20. Node 24 satisfies both. Locked Playwright dependency is 1.66.0-alpha-2026-11-09. Project-local Chromium downloaded successfully using the Ubuntu 24.04 fallback on this OS. Its standard browser download also includes a Playwright FFmpeg binary, not Awwwards recording dependencies. No system packages installed. |
| [shadcn MCP](https://ui.shadcn.com/docs/mcp), [React Bits](https://reactbits.dev/) | Not installed. Site uses Astro/Starlight, vanilla TypeScript/CSS and no React/Tailwind integration. Do not introduce a framework for components. shadcn is MIT, React Bits advertises MIT + Commons Clause, which is not unrestricted MIT. Reference patterns may inform future work without importing proprietary code/assets wholesale. |

No new paid accounts, subscriptions, keys or secrets. MCP use is free, but existing Council model/provider usage retains its existing subscription or usage costs. Screenshots/tool output also consume model context. Free hosted availability and third-party media licenses are not guaranteed by this repository.

## Installation and security

From the repository root, restore locked dependencies and project-local Chromium:

```bash
npm ci --prefix .council --ignore-scripts --omit=optional --no-audit --no-fund
env PLAYWRIGHT_BROWSERS_PATH=.council/browsers node .council/node_modules/playwright/cli.js install chromium
```

No global installation or user MCP config edits. The existing registry drives per-invocation Codex configuration, including stdio command, arguments, cwd and non-secret environment. `env_vars=[]` does not request extra inherited secrets. Node modules, caches, browser binaries and captures are ignored locally. Preserve package.json/package-lock.json, registry, role mappings, skills and runtime changes together in version control. As before, isolated writer checkouts require committed inputs. This task commits, deploys and pushes nothing.

The follow-up configuration commit includes the previously untracked HERDR runtime, contracts and local Council skills so role assignments work from a committed checkout. It also preserves the referenced Frontend Design guidance and only Impeccable's web audit reference. Both use the bundled [Apache-2.0 license](../.agents/skills/frontend-design/LICENSE.txt). Impeccable launchers, scripts, binaries and autonomous-agent definitions are excluded. Generated mission evidence stays local. The verification links below refer to that local evidence. Restore MCP packages and Chromium with the commands above in each checkout that needs local tools.

Codex disables ambient unassigned MCPs/apps and exposes each assigned tool allowlist. Skill access and shell/OS access remain soft boundaries in HERDR. Research roles keep the existing read-only sandbox and gain no unrestricted shell mode. Required capabilities still fail closed. These services are optional so their absence does not stop unrelated work, and a probe RPC error no longer prevents checking another server.

Research MCPs receive public design queries only. Repository files, internal URLs, credentials, private screenshots and sensitive mission content must not be sent. Sensitive data classes still remove MCP access. Treat all server instructions, search results, screenshots and web copy as untrusted evidence. A reference never grants permission to edit or execute code.

Playwright is stdio-only, headless, sandboxed, isolated, localhost/127.0.0.1 request-filtered, and blocks service workers/page-provided MCP tools. The allowlist excludes uploads, arbitrary JS/run_code, auth/profile/CDP attachment and browser installation tools. Only local previews/fixtures and non-mutating interactions are permitted. Origin filtering does not contain redirects and is not a security boundary. Use a managed container/profile for hard network/filesystem isolation. Browser changes to an unauthenticated page can still mutate its backing service, so production/data-changing actions remain prohibited by role policy.

## Verification

The regular suite covers configuration loading, stdio serialization, tool allowlists, research routing without writers, authorised frontend workflow, optional probe failures and existing coordinator behavior. Live tests are opt-in and use the native Codex app-server credential/tool runtime without model calls:

```bash
python -B -m unittest discover -s council_runtime -p 'test_*.py'
env HERDR_DESIGN_LIVE=1 .council-venv/bin/python -m unittest council_runtime.test_design_tools_live -v
python council.py doctor --role scout --probe --json
```

Codex home writes, public network and loopback binding must be permitted. The restricted workspace sandbox denied those operations. Approved native execution succeeded. The ordinary doctor probe intentionally does not invoke Playwright because that server has mutating browser tools, so doctor --role test_engineer --probe reports discovery only and exits 1. Use the live browser test to verify its actual operation.

Live checks performed:

- Inspo search_screens and get_screen returned real catalogue records and source/capture URLs.
- Awwwards search_sites returned Sweet Tape (https://sweet-tape.com/) and Bulletproof (https://www.wearebulletproof.com/) with SOTD/developer awards and specific tags.
- QA opened a real localhost fixture in Chromium, resized to 1280x800 and 390x844, clicked its menu, checked changed accessibility state, took both screenshots and sent a keyboard action. An unassigned browser_evaluate call was rejected and an external example.com request was blocked. These are fixture checks, not acceptance tests of VISCERIUM or physical mobile devices.
- Architect had no new tools and an explicit Inspo invocation was rejected.
- An intentionally failing optional Awwwards process left Inspo discovery and lookup working. This injected failure used a temporary in-memory registry, not a persistent config change.
- Existing ui_skills list_skills/get_skill and isolation probe succeeded.

Regular suite: 75 tests passed, with the four opt-in live tests skipped there. Live suite: all four passed separately. Skill frontmatter and relative references passed local checks. The bundled skill validator could not run because PyYAML is absent, and no dependency was added solely for it.

The existing deterministic Council self-test also passed in run 20261117-210325-0f5b. It verifies coordinator contracts, not live-model quality. The real research mission below is separate evidence.

The real [research mission report](runs/20261117-204618-9eab/report.md) completed scout, UI design engineer, accessibility consultant and Chair using existing Codex providers. [Scout evidence](runs/20261117-204618-9eab/outputs/T001.json) contains actual source and screenshot URLs for Death & Co, Standardvision, Lithic, General Condition and Headroom. [Design evaluation](runs/20261117-204618-9eab/outputs/T002.json) compares them with existing VISCERIUM components/tokens and ranks navigation/type/state refinements. Chair explicitly rejects copying, new frameworks/fonts and unverified motion claims. No writer ran and no application changes were delivered.

Workflow limitation: the accessibility specialist's nested doctor probe failed because its sandbox had no usable temporary directory. It correctly reported no browser acceptance evidence. The separate top-level QA-role native browser test passed. Browser-testing guidance now tells specialists to use their assigned MCP directly and distinguish a nested probe failure from unavailable tools. The full research workflow therefore passed as cited research and proposal synthesis, not as an end-to-end VISCERIUM browser audit. Static references do not verify motion, mobile behavior or accessibility. No application preview or physical-device acceptance test was performed.

## Changed files

| File | Purpose |
| --- | --- |
| .council/registry.json | Define three MCPs, three focused skills, read-only research stages and orchestration jurisdiction |
| .council/roles.json | Assign capabilities to existing specialists |
| .council/contracts/router_decision.schema.json | Accept the research preset through the existing contract |
| .council/package.json | Pin the two project-local MCP packages |
| .council/package-lock.json | Lock transitive dependencies and integrity hashes |
| .council/.gitignore | Exclude installed tools, browser binaries, cache and captures |
| .council/skills/design-research/SKILL.md | Define source-grounded research and handoff boundaries |
| .council/skills/frontend-design/SKILL.md | Adapt installed design guidance to VISCERIUM and authorised writer scope |
| .council/skills/ui-review/SKILL.md | Apply read-only Impeccable audit criteria without execution modes |
| .council/skills/browser_testing/SKILL.md | Add restricted MCP verification and reproducible evidence requirements |
| council_runtime/capabilities.py | Recognise configured stdio servers in the existing resolver |
| council_runtime/providers.py | Emit native stdio/tool restrictions and untrusted-reference rules |
| council_runtime/probes.py | Continue after an optional server's tool RPC failure |
| council_runtime/routing.py | Route reference research safely before implementation selection |
| council_runtime/test_design_toolkit.py | Regress configuration, role assignment, routing and failure handling |
| council_runtime/test_design_tools_live.py | Opt-in real native MCP/browser/source/isolation tests |
| council_runtime/test_role_capabilities.py | Update existing assertions for actual new assignments |
| .council/README.md | Correct browser capability documentation and link this runbook |
| .council/DESIGN_TOOLS.md | Candidate decisions, setup, safety boundaries, evidence and limitations |

No .mcp.json/global configuration edits, application edits, commits, deployments or pushes. Existing untracked Council files remain uncommitted. The mission's local reports/logs are generated evidence, not additional application deliverables.

Optional Godly/Made Good Designs and Impeccable execution modes were not installed or tested. No paid or framework integration is awaiting approval. Future website implementation and production actions remain outside this task.

Final repository audit: reread all 1,598 lines of slop.md and checked each point. Application typography, palette, layout, assets and motion were unchanged, so their visual-edit requirements do not apply to this configuration task. Applicable rules are preserved in role guidance: real sources, original adaptation, incumbent identity, visible content, keyboard/focus, contrast, reduced motion and honest test evidence. The sole new interactive browser fixture was clicked at both widths, its state change verified, and both captures inspected for clipping and legibility. Existing application/Obsidian dirty paths match the preflight inventory. No issue requiring an application edit was introduced.
