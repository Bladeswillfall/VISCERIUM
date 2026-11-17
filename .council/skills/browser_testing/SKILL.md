---
name: browser_testing
description: Run the repository's Playwright browser tests as read-only acceptance evidence.
---

# Browser testing

Use the repository's committed Playwright configuration and tests. Do not change source files, snapshots, baselines, or credentials.

Use for rendered UI verification. Input: explicit local preview URL, affected surfaces, acceptance criteria and delivered changes. Tools: the role's assigned Playwright MCP allowlist and existing local Playwright tests. Prefer installed dependencies. Never install tools or widen browser origins during review.

Use the assigned MCP tools directly. A nested doctor probe may fail because its sandbox cannot create a second runtime or temporary directory. Report that probe limitation separately and try the already assigned tools before concluding that browser access is unavailable.

The MCP starts an isolated headless Chromium with localhost/127.0.0.1 request allowlisting, service workers blocked and no page-provided MCP tools. Use local fixtures/previews only. No login, production forms, external navigation, file://, uploads, arbitrary JS evaluation, browser extension/CDP attachment or persistent profile. Origin filtering does not contain redirects. Stop on unexpected navigation and report it.

Check desktop and mobile widths, keyboard/focus, nav open/close and every affected control, empty/error states, clipping/overflow and console errors. Screenshots and accessibility snapshots complement real interactions. Use existing tests for reduced-motion, JS-disabled and touch behavior the restricted MCP cannot exercise. State emulation/engine. Do not imply physical-device coverage.

Return failures in the specialist evidence contract with URL, exact steps, viewport, expected/actual result, tool/command and screenshot paths. Delegate design judgment to ui_design_engineer and source fixes to frontend_engineer via Council next_actions. Evidence files/test outputs are allowed. Code, snapshots/baselines, config, browser limits and external state need separate authorisation.

- State the exact browser command, result, and affected spec.
- Treat a missing browser/runtime as an environment limitation, not an application failure.
- Only report browser acceptance evidence that actually ran.
