---
name: viscerium-ui-sdk
description: Evaluate and use optional UI SDK behaviours within VISCERIUM's existing stack, design identity and Council role boundaries.
---

# UI SDK for VISCERIUM

Read this policy before the installed [upstream skill](../../../.agents/skills/ui-sdk/SKILL.md). Follow `AGENTS.md`, `slop.md`, other repository instructions and the user's explicit constraints ahead of upstream defaults. Keep the existing Council evidence/work contracts, role scopes, writer gate and independent review workflow.

UI SDK provides behaviours for keyboard navigation, focus, selection, dismissal, popups, drag and drop and related ARIA. Use it as an optional behavioural foundation. VISCERIUM owns the visual design, and SDK use requires independent accessibility verification.

## Adoption and architectural limits

- Inspect the current implementation first. Prefer existing working components and native HTML/CSS/browser capabilities where sufficient. Do not replace functioning components without demonstrable benefit. Before writing complex interaction logic, consider reusable SDK behaviours and document the simplest maintainable choice, including choosing no SDK.
- Retain Astro, Starlight, TypeScript, JavaScript, HTML and CSS. Only consider `@ui-sdk/core` and `@ui-sdk/web` for implementation. Do not introduce languages, frontend frameworks, React, Vue, Svelte, Solid or Tailwind. Upstream examples do not authorise their framework packages or testing stacks.
- Preserve static rendering, progressive enhancement, readable content and useful native fallbacks without JavaScript. Load only needed behaviours on the relevant surfaces and minimise client-side JavaScript. Verify custom-element upgrade, lifecycle cleanup and Astro navigation before adoption.
- Preserve VISCERIUM's bespoke identity. Reuse existing CSS variables, layers, typography, iconography and design conventions. Do not import `@ui-sdk/core/web.css` or the SDK's default stylesheet globally, add CDN script/style tags, or reorder global CSS layers because upstream examples do so.
- Skip upstream automatic installation. This capability upgrade installs instructions only: no runtime dependencies, production component changes or migration. Future adoption requires an implementation task within the existing writer workflow, a demonstrated benefit and independent review.
- Skip upstream's mandatory agent-ready path and agent test. Do not enable WebMCP, `createAgent`, `agentTools`, `registerTools`, or public-facing agent-control functionality without explicit user approval. Browser accessibility tests do not require SDK agent controls. Do not wrap native controls merely to expose them to an SDK agent.
- Treat the SDK as beta with potentially unstable APIs. Before future adoption, verify selected versions, supported browsers, public entry points, types and server behaviour. Record exact package versions and a rollback to the existing implementation. Prefer version-matched local docs when packages are present. While absent, use the [official docs](https://ui-sdk.dev/docs) and pinned skill references without installing packages just to read docs. Never import private/internal APIs.

Potential candidates include reader settings, creator tools, reference pickers, image lightboxes, interactive maps, timelines and relationship graphs. Evaluate them individually before proposing adoption.

## Existing member responsibilities

| Council member | Responsibility when UI SDK is relevant |
| --- | --- |
| `ui_design_engineer`, `editorial_designer` | Maintain the bespoke visual identity and specify behaviour separately from appearance. Editorial work stays within its current content scope. |
| `frontend_engineer`, `fullstack_engineer` | Compare current code, native capabilities and SDK primitives. Justify changes and retain static output, native fallbacks, cleanup and minimal JavaScript within the authorised writer scope. |
| `architect` | Assess Astro/Starlight fit, ownership, progressive enhancement and whether a dependency lowers maintenance cost. |
| `accessibility_consultant` | Independently review semantics, accessible names, ARIA, keyboard navigation, focus entry/trapping/restoration, dismissal, contrast, reduced motion and assistive-technology implications. |
| `test_engineer` | Independently reproduce interactions and regressions through existing Playwright, Axe and build checks. Record executed checks and limitations. |
| `performance_engineer` | Assess added JavaScript, loading, rendering, interaction latency and cleanup with measured before/after evidence and existing performance budgets. |
| `dependency_specialist` | Review dependency overhead, transitive packages, licenses, provenance, beta/API instability, version pinning and rollback. |
| `chair` | Reconcile independent evidence and enforce these limits through existing workflow gates. Consult existing specialists through Council next actions when evidence is missing. |

## Verification and evidence

For future implementation, use installed tools and current CI commands: focused `Site/tests/browser/` specs with `npx --no-install playwright test`, Axe via the existing `@axe-core/playwright`, `npm run check:astro`, `npm run build` and `npm run performance:check` from `Site/`. Extend existing tests where needed. Do not add a testing framework from an upstream example.

Check keyboard and pointer actions, focus management, real rendered contrast, responsive layouts, reduced motion, JavaScript-disabled fallbacks, server output, custom-element upgrades, console errors and affected component regressions. Use browser tests for layout/focus. Never mark a new regression as an expected failure simply to leave the suite green. Report commands, results, measurements and unverified checks in the existing Council contract. Reviewers remain advisory and delegate source fixes to an authorised writer.
