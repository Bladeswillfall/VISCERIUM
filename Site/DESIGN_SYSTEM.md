# VISCERIUM design system

The public Codex already has token, typography, layout, navigation, accessibility and era-specific style layers. This contract formalises ownership so new UI extends that system instead of creating isolated styling islands.

## Foundations

- Colour: semantic variables in the colour-token layer. Components should not introduce repeated raw colour values when an existing semantic token describes the role.
- Typography: shared type roles for reading copy, interface text, display text and code/data.
- Spacing: use a small shared scale; avoid component-specific near-duplicate spacing values without a layout reason.
- Motion: motion is optional enhancement and must obey the accessibility reduced-motion contract.
- Breakpoints: responsive behaviour should follow shared content/layout needs rather than device-brand breakpoints.
- Iconography: icons supplement labels and state; unfamiliar actions require accessible text.

## Component primitives

Prefer reusable primitives/patterns for buttons, links, badges, panels, callouts, dividers and form controls. Reuse does not require turning the Codex into a generic component library: patterns should exist because VISCERIUM uses them repeatedly.

## Domain patterns

The design system may define higher-level VISCERIUM patterns including article headers, metadata/infobox regions, relationship blocks, galleries, maps, timelines and entity cards.

Era styling should modify approved tokens/pattern accents rather than fork the complete component implementation for CITADEL, SMOG, NEARSIGHT or ENTROPY.

## Ownership rule

One stylesheet/module should own each global visual concern. When a new rule conflicts with an old owner, consolidate or replace the old rule rather than layering another override on top.

## Implementation path

1. Inventory existing CSS tokens and repeated raw values.
2. Name the stable semantic tokens already in use.
3. Identify genuinely repeated primitives and patterns.
4. Migrate incrementally with visual-regression/unit coverage where practical.
5. Keep article content portable: the design system presents Markdown/YAML; it does not become the canonical store for lore.

## Enforced design system migration

Reference: [Polar Orbit: Building an LLM-safe design system](https://polar.sh/blog/orbit-llm-safe-design-system).

The aim is to stop new design drift without changing the current appearance. Keep Astro, Starlight, the existing CSS cascade, Markdown, reader themes and era identities. Do not add a UI framework.

### Phase 1: Inventory and initial enforcement

- [x] Add a CSS parser-based inventory and a check for new direct hexadecimal colour values and `!important` declarations in `src/styles/**/*.css`.
- [x] Add the check to the existing repository baseline command. Reuse the PostCSS version already resolved in the lockfile.
- [x] Add focused tests for the policy, permitted tokens, existing declarations and new violations.
- [x] Record the initial standalone CSS inventory from the PR against main.
- [x] Extend the check to compound hex colours, Astro style blocks and literal inline style attributes.
- [x] Add an inventory of repeated typography, spacing, radii and shadow values.
- [x] Check literal colour functions and named colours in CSS.
- [x] Review the first repeated-value inventory.
- [x] Review examples of dynamic inline styles and extend the base comparison to explicit dynamic attributes.
- [ ] Add reviewed, narrow exceptions for new calculated geometry where necessary.
- [ ] Record CI duration, test duration and CSS transfer sizes before migrations. Compare the same measurements after each significant change.

Run from `Site/`:

```sh
npm run lint:design -- --inventory
npm run lint:design -- --inventory --details
npm run lint:design
npm run lint:design -- --base main
```

The check parses CSS with PostCSS, tokenises values with CSSTree and parses Astro templates with the Astro ESLint parser. It checks CSS and Astro files under `src/`. On a pull request, it compares each file against the first parent of the merge commit. Local runs compare against main unless a different base is supplied. Existing findings may remain or be removed. A new finding, including a duplicate or a changed selector or value, fails the check. A moved legacy declaration may require conversion to a token.

Only custom property declarations in `color-tokens.css` and `era-styles.css` may add hex values, literal colour functions or named colours. The rules include colours within gradients, shadows, shorthands and variable fallbacks. They ignore strings and URL tokens. The named-colour rule checks colour-related properties and custom properties. It permits `currentColor`, `transparent` and system colours. Relative colour functions with `from`, `color-mix()` and `light-dark()` remain available for token-derived colours. Literal colours inside these functions still trigger the rules. Presentation declarations in the colour owners must use tokens. The `!important` rule applies to both files too. The inventory counts rule findings, not unique declarations. A declaration can trigger both rules.

New explicit `style` attributes in Astro templates fail the check. This includes literal strings and dynamic expressions. The check compares existing attributes against the base commit. Adding an attribute or changing its expression requires migration to a CSS rule or a reviewed, narrow exception. Existing calculated styles remain valid under the base comparison. Attribute spreads and changes to the values supplied by an unchanged expression are not covered. The check does not cover JavaScript styles, SVG presentation attributes or external stylesheets. Do not treat a passing check as complete design compliance. Extend the check incrementally with parser-based rules and tests. Do not add broad file exemptions to resolve a violation.

The checker also resolves `var(--codex-…)` references against custom property declarations in the scanned CSS and Astro files. It checks references in fallbacks and nested functions. It compares the complete base and proposed token inventories, so removing the last definition of a token can fail a check in an unchanged consumer. Other namespaces are outside this rule. Existing unresolved references remain eligible for review. A global declaration proves that a name exists, not that it is available in a particular route or CSS cascade. Runtime-only definitions, JavaScript references and `@property` registrations are not resolved. Review these cases before adding a narrow exception. Do not add dummy definitions to silence the checker.

The first token-resolution run at `21bff19` passed repository checks and all 680 unit tests. It found two unresolved references, both to `--codex-z-tooltip` in article previews and smart tooltips. Both use a fallback of 1000. Define this existing semantic layer in `ion-layers.css` with the same value. Keep the fallbacks and the existing stacking order.

The first PR check on 31 December 2026 reported 39 standalone stylesheets, 455 findings, zero new violations and 233 ms of checker time. This measurement predates the tighter colour-owner rule above. CI now prints findings by stylesheet and rule. The revised standalone check reported 455 findings (10 direct hex and 445 important), zero new violations and 127 ms. The largest important counts were timeline-canvas (87), start-here-pages (51), header-controls (36) and navigation (34). All 673 unit tests passed in 4.512 seconds. These figures predate the expanded CSS and Astro coverage. The checker skips a second parse when the base and current file contents match.

Commit `76807e9` expanded the check to 105 CSS and Astro files. CI reported 546 findings (521 important and 25 hex), zero new violations and 465 ms. All 675 unit tests passed in 6.115 seconds. The expanded inventory prints up to eight repeated values per group, ordered by occurrence count. It reports the number of files that use each value. It excludes values containing `var()`, common resets and CSS-wide keywords. These results identify candidates for review, not mandatory token replacements.

Commit `08390e2` passed 677 unit tests in 4.323 seconds. CI reported 550 findings across 105 files, zero new violations and 885 ms. The first repeated-value inventory found 27 uses of `gap: 1rem` in 18 files, 17 uses of `.75rem` in 16 files, 13 uses of `.5rem` in 11 files and 16 uses of `border-radius: 999px` in 12 files. No repeated shadow value appeared under the inventory's current filter. The inventory excludes automatic margins and normal values. The earlier filter excluded font-loading properties, but still counted font-face weight descriptors. The revised inventory excludes all `@font-face` declarations and includes shadows that use colour variables.

### Phase 2: Complete shared tokens

Use the existing `--codex-space-sm`, `--codex-space-md`, `--codex-space-lg` and `--codex-space-xl` tokens for exact matching gap values of .5rem, .75rem, 1rem and 1.5rem. This rule applies to single-value gap, row-gap and column-gap declarations. Use `--codex-radius-pill` for 999px border radii. Preserve deliberate circular shapes, other bespoke spacing and responsive values. The checker reports new exact-value violations and suggests the corresponding token. Existing violations remain eligible for incremental migration.

The first production migration replaces 8 declarations in header controls, navigation and reader settings with their existing tokens. The tokens retain the same values. No new tokens, selectors or layout rules are necessary. Rendered verification remains part of CI and review.

The second migration replaces 25 matching declarations across 7 stylesheets. It changes only exact single-value gaps and 999px radii. It retains the original selectors, declaration order, breakpoints, and route imports. Shared timeline styles and forced overrides remain unchanged. CI for the preceding commit reported 635 findings across 106 files, zero new violations and 725 ms. All 679 unit tests passed in 4.254 seconds.

CI for `a0b7fb7` confirmed 610 findings across 106 files, a reduction of 25, with zero new violations. The checker took 1.011 seconds. All 679 unit tests passed in 6.986 seconds.

The third migration replaces 20 declarations in 11 Astro components and pages. Only CSS values change. Preserve existing markup, selectors and intentional circular shapes. The shared timeline styles remain unchanged.

CI for `2e4cb51` confirmed 590 findings across 106 files, zero new violations and 640 ms of checker time. The fourth migration replaces 25 matching declarations in 11 source files, including compact CSS rules. It retains the existing selectors, values and load boundaries. The five remaining shared-value findings occur in `timeline-canvas.css`, `timeline-chronicle.css` and `timeline-controls.css`.

CI for `cc58b07` passed all required checks. The checker found 565 existing findings and zero new violations across 106 files in 1.077 seconds. All 679 unit tests passed in 4.068 seconds. Browser checks reported 292 passed and one skipped. The separate enabled contact form check passed. Astro checked 410 files without errors. The build produced 699 pages. Global CSS remained at 36.7 KB gzip and representative article resources at 56.3 KB gzip. The Obsidian build and checked-in bundle comparison passed.

CI for `f95538e` passed the required check, all 679 unit tests and 292 browser tests, with one skipped. The checker reported 561 findings and zero new violations in 655 ms. The unit tests took 6.895 seconds.

The fifth migration replaces four exact gap declarations in website-only timeline chronicle and controls CSS. The Obsidian entry point imports only `timeline-canvas.css` and `timeline-vis.css`. Keep the remaining `gap: 1rem` in `.vc-timeline-index` until the generated plugin bundle can be rebuilt. Use `var(--codex-space-lg, 1rem)` when migrating it. Run `npm run build:sync` in `Tools/obsidian-viscerium-timelines` and commit the generated Vault payload. Do not hand-edit the generated CSS. The current environment cannot install the pinned build dependencies. A temporary CI step generates the six non-forced candidate substitutions (one gap and five weights) with the pinned plugin build. It checks that JavaScript and the manifest are unchanged. It emits the generated CSS and its Git blob hash. Commit the exact generated bytes alongside the source substitutions, then remove the temporary step. Do not merge with that step present.

Commit `ec5e77c` passed all 678 unit tests in 6.181 seconds. The repository check rejected the checker itself because its complexity reached 21. Extract reporting from the check loop rather than raise the complexity limit.


- [x] Identify the initial shared spacing and pill-radius values in `color-tokens.css`.
- [x] Require existing tokens for exact shared gap values and the 999px pill radius.
- [x] Migrate matching declarations in shared header, navigation and reader settings.
- [x] Extend exact-value migration to shared layout, homepage, Start Here, era primers, Support, Contact and Degel System.
- [x] Migrate exact matching gap and pill-radius declarations in the footer, sidebar, language menu, contributor and attribution components, references, webmentions, glossary, support and 404 page.
- [x] Migrate the remaining matching declarations in site-only specialist and compact CSS rules.
- [x] Migrate the four remaining site-only timeline gaps and identify the actual shared stylesheet boundary.
- [ ] Migrate the remaining shared canvas gap with a matching fallback and regenerate the checked-in Obsidian bundle.
- [x] Define the existing regular, medium, semibold, bold and extrabold weights in the typography owner. Migrate the first shared and route styles.
- [x] Enforce the shared presentation weight scale and consolidate the matching search-result and tooltip shadows.
- [x] Migrate exact weights in common article, footer, language, contributor, reference and navigation components.
- [x] Migrate the remaining non-forced ordinary site weights in archive, map index, calendar badge, category index, Degel System, era styles, search and website timeline styles.
- [x] Consolidate the remaining repeated cross-file sidebar indicator shadow and retain distinct local shadows.
- [x] Review matching radius literals. The remaining .5rem literals style a card and a preformatted block, not ordinary controls. Keep them independent of the control radius.
- [ ] Review remaining control states and forced cascade overrides.

The forced-override review covers the major sidebar, header, editorial shell, Start Here, calendar, graph, code block and timeline rules. Many declarations compensate for Starlight or preserve hidden states and responsive geometry. The physical and logical dimension pairs are not assumed equivalent in every writing mode. The final Start Here light-link rules use a different cascade layer, where important declarations take precedence over unlayered important declarations. Do not remove them based on selector specificity alone. The artifact note trigger declares `line-height: 1 !important` before a forced font shorthand that already sets the same line height. Remove that redundant declaration and retain the shorthand. Use `npm run lint:design -- --inventory --details` for exact source locations during the remaining audit. This inventory is read-only and does not change enforcement or normal CI output.

CI for `6ed8545` passed repository checks, the production build, Astro type checking across 411 files and all 684 unit tests in 7.451 seconds. The checker reported 574 findings and zero new violations across 107 files in 953 ms.

The sidebar shadow migration preserves its local colour scope. Remove two redundant forced `background-image` resets from the header search button because the preceding colour-only `background` shorthands reset that property. Remove one redundant `border-block-start` reset from the desktop sidebar summary because the preceding `border: 0` already resets every side. Retain the shorthands and their importance. Do not remove the remaining forced declarations without cascade evidence.
- [x] Preserve the square structural radius, the .5rem ordinary control radius and intentional pill shapes. Enforce the fixed scale owners.
- [x] Keep theme and era resolution in their existing owners. Preserve renderer-specific palettes and intentional differences.
- [x] Move the remaining literal CSS colours outside the palette owners into their corresponding named palette values. Retain the exact colours and alpha values.

CI for `28cb4e2` passed repository checks, production build and all 684 unit tests in 6.064 seconds. It reported 571 findings, zero new violations and 1.073 seconds of checker time. The colour migration centralises the existing sidebar depth palette, atlas marker materials and shadows, diagram accents, and shadow fallbacks in `color-tokens.css`. The atlas retains its era selectors, shapes and fixed sRGB materials. The diagram retains its separate light and dark accent mappings. The mask stops use the existing fixed-dark token. Retain the literal feature-detection condition in `@supports` and CSS system colours in forced-colour rules. No broad checker exemption is added. Check the new colour inventory and browser results before marking this work verified.
- [x] Add a repository-wide check for new undefined `--codex-` references in CSS and Astro style blocks.
- [x] Review the initial unresolved `--codex-` inventory. Declare the missing tooltip layer in its existing owner.
- [x] Protect fixed shared scale definitions against new local overrides. Keep the rule limited to the established spacing, radius, weight and shared-shadow tokens.

The checker now rejects a new declaration of a fixed shared token outside its owner. Spacing, structural and control radii, tooltip and search shadows belong to `color-tokens.css`. The weight scale belongs to `typography.css`. The sidebar state shadow belongs to `navigation.css`. This rule does not prohibit local renderer variables or legitimate theme and era palette mappings. Changes within an owner still require review. The Git integration test checks the actual comparison against a temporary repository, including deleted token definitions, untracked CSS and a corrected change.

CI for `2752a15` passed repository checks and all 681 unit tests. The checker reported 561 findings, zero new violations and 877 ms. No unresolved Codex token references remained in the scanned styles.

The typography owner now defines `--codex-weight-regular` (400), `--codex-weight-medium` (500), `--codex-weight-semibold` (600), `--codex-weight-bold` (700) and `--codex-weight-extrabold` (800). The first migration replaces 55 exact weight declarations across 10 stylesheets. The second migration replaces 21 non-forced weight declarations in maps, relationships, world graphs, calendar and article styles. The cumulative total after the second migration is 76 weight substitutions. CI for `7796855` passed repository checks and all 683 unit tests in 6.484 seconds. The expanded rules reported 643 findings and zero new violations in 698 ms. The third migration replaces 45 non-forced weights across 15 site-only files. The cumulative total after the third migration is 121. CI for `a0be3a2` passed repository checks, the production build and all 683 unit tests in 5.227 seconds. The checker found 598 findings and zero new violations in 745 ms. The fourth migration replaces 24 site-only weights, for a total of 145. Retain the forced display-font weights, shared Obsidian canvas weights and document-artifact weights. The latter represent independent renderer typography. The second migration retains all `!important` declarations. The existing Cinzel weight override retains its literal 400 and `!important` until the cascade can be reviewed separately. Use the scale for existing presentation weights. Keep font-face descriptors, family selection, variable font ranges, role-specific sizing and dyslexia overrides unchanged. Do not treat a matching weight as evidence that two distinct typography roles should share every property.

The shadow inventory previously excluded values containing a variable. It now includes token-derived shadows and excludes direct token references. The search results for maps and relationships share one shadow. Smart tooltips and era primer tooltips share another. Define these two complete values in the colour owner. The active sidebar indicator also has two identical declarations. Define its token on `.sidebar-content` in `navigation.css`, where the navigation-specific accent resolves. Preserve the distinct Leaflet popup shadow and local artifact shadows. The shared-value rule requires existing weight and shadow tokens for exact matching presentation declarations, except font-face descriptors. Retain other deliberate weight values, such as 650.

CI for `baa1a31` passed 682 unit tests and the production build. The design checker found 561 findings and one new violation in 1.014 seconds. The change to the existing Cinzel forced weight override caused the failure. Restore the original declaration without weakening the rule. The new weight rule expands the finding inventory, so compare totals by rule rather than treating the increase as new debt.

CI for `b781aa1` passed repository checks and all 684 unit tests in 5.318 seconds. The colour migration removed all 29 raw-colour findings outside the owners. The checker reported 542 total findings, zero new violations and 1.162 seconds of execution time.

### Phase 3: Typed components and controlled styling

`ReaderPreferenceSwitch.astro` is the first migrated control. It renders the four existing reader preferences as native checkboxes with switch semantics. Its `preference` prop accepts only `dyslexia`, `previews`, `sensitive` or `shortcuts`. The caller supplies the label and description. The component owns the class names, accessibility attributes and script hooks. It does not accept arbitrary classes or styles. Keep the shared styles in `reader-settings.css`. Astro-aware checks reject additional attributes and prop spreads on direct `ReaderPreferenceSwitch` calls. They also reject the four preference hooks outside their owning component. This rule covers explicit attributes on direct calls, not aliased imports, dynamically created DOM or hooks introduced through spreads on native elements. Existing browser tests cover keyboard operation, theme persistence and mobile controls. The mobile accessibility test also checks sensitive-media opt-in and reversal.

Commit `d6a7143` passed repository checks and all 679 unit tests in 5.905 seconds. The checker reported 635 findings, zero new violations and 912 ms across 105 files. The increase reflects the expanded rules.

`ReaderThemeOption.astro` owns the three native theme radios and their icon and translation mapping. Its only prop is `theme`, restricted to `auto`, `light` or `dark`. Preserve the fieldset, radio order, name, data hook and Starlight `ThemeSelect` bridge. The same checker protects its closed interface and reserves its explicit data hook. The existing browser tests cover theme selection and persistence. Remove the three source-text assertions for the former literal radio attributes rather than duplicating browser coverage.

Existing calculated style attributes include local icon URLs in `CodexIcon.astro`, map geometry in `DegelSystemExplorer.astro`, graph geometry in `RelationshipTreeDiagram.astro`, archive aspect ratios in `pages/archive/index.astro` and scale ticks in `UnitReferenceGuide.astro`. The base comparison preserves these expressions. Do not exempt entire files or remove the calculations. Review future changes at the attribute level. This list is not a complete inventory.

Commit `17fc343` passed repository checks, the production build and all 679 unit tests in 4.507 seconds. CI inspected 106 CSS and Astro files in 944 ms, with 635 existing findings and zero new violations.

The existing `npm run build` already calls the full `npm run check:astro` through `prebuild` and `scripts/run-build-validation.mjs`. CI for commit `a9e7cde` checked 410 files and reported zero errors before the production build. The additional scoped check failed because it omitted the Starlight locals augmentation. Remove the duplicate scoped check and retain the existing full-project gate. The Cloudflare build path skips duplicate prebuild validation. The required PR production build runs the full check.

The existing `.codex-link-button` class has no direct Astro consumers in the source inventory. Do not create a wrapper solely for its CSS definition. The homepage actions use a separate design and analytics hooks. The search trigger, settings trigger and continuity links also have distinct semantics. The existing atlas and relationship graph focus buttons use identical markup and the same controller. `ExplorationFocusButton.astro` now owns both native buttons, their translated accessible names and their data hooks. It accepts no styling or other props. The browser check for mobile relationship search now checks focus mode by pointer and keyboard within the existing session. The existing RTL atlas test continues to exercise the other consumer.

- [x] Inventory shared controls and identify a repeated focus button in the atlas and relationship graph.
- [x] Consolidate both focus buttons and enforce ownership of their hooks.
- [x] Introduce typed reader preference and theme option controls. Migrate the four switches and three theme radios.
- [ ] Apply closed, semantic variant and size types to other recurring controls. Preserve native HTML semantics, keyboard behaviour, accessible names and focus states.
- [x] Confirm that the required PR build already runs full-project Astro type checking. The initial measured result is zero errors across 410 files.
- [x] Enforce both closed reader control interfaces and reserve their native hooks for their owners.
- [ ] Extend the same protection to subsequent migrated controls. Do not ban semantic HTML in editorial content.
- [x] Document the specialist boundaries below. Keep calculated geometry separate from arbitrary presentation.

#### Specialist boundaries

These are review boundaries, not blanket lint exemptions. The checker still compares CSS and Astro findings with the base commit. It rejects new or changed inline styles unless the policy explicitly permits the expression. Preserve the following existing requirements:

| Scope | Reason and review requirement |
| --- | --- |
| `CodexIcon.astro` and `LocalIcon.astro` | Local icon asset URLs and SVG geometry. Keep colour inherited from the interface. Review new dynamic URLs or presentation attributes separately. |
| `DegelSystemExplorer.astro`, atlas maps and graph components | Coordinates, aspect ratios, marker geometry and ELK positions come from renderer data. Preserve calculations and library hooks. Fixed map materials and graph sRGB palettes belong to the palette owner. |
| Timeline canvas and vis styles | The Obsidian plugin imports these files. Preserve its standalone typography and geometry. Rebuild the plugin payload before committing changes to shared styles. |
| `artifact-documents.css` | Document artifacts have independent print and presentation typography. Retain their intentional differences. |
| Starlight, Telescope, Leaflet and Cytoscape integrations | Preserve native and library-specific semantics, stacking order and renderer requirements. Remove forced overrides only with evidence of equivalent cascade behaviour. |
| `era-styles.css` and Storyteller view | Era identity, tab shapes and editorial accents are intentional. Keep palette definitions in their owner. |
| `a11y.css` and forced-colour or reduced-motion rules | Retain accessibility overrides that prevent hidden content, inaccessible controls or unwanted motion. |

The current scan covers CSS and Astro style blocks and explicit Astro attributes. It does not enforce generated DOM, SVG presentation attributes, JavaScript styles or Markdown/MDX markup. Review those separately. Do not use these boundaries to introduce arbitrary new styling or suppress existing findings.

CI for `c182b20` passed repository checks, the production build, the Obsidian plugin and all 685 unit tests in 6.667 seconds. Astro checked 412 files. The checker reported 542 findings across 108 files in 765 ms. No new findings occurred. The remaining findings comprise 518 forced declarations, 14 shared-value literals and 10 dynamic style attributes. The repeated shadow inventory now contains only duplicates within individual files. Do not introduce global tokens solely for these local values.

CI for `b19267e` passed repository checks and all 687 unit tests in 6.754 seconds. The checker reported 542 findings and zero new violations in 767 ms. The new token owner rules and temporary Git repository test passed.

CI for `da2dda7` passed repository checks, the production build, Obsidian plugin verification, the enabled contact form check and all 687 unit tests in 6.523 seconds. The browser run reported 292 passed and one skipped. The checker reported 541 findings and zero new violations in 1.005 seconds. Global CSS was 37.1 KB gzip and the representative article resources were 56.7 KB gzip, up 0.4 KB each from the earlier 36.7 KB and 56.3 KB measurements. Both remain within budget. The maintainer also reported a quick visual inspection without apparent regressions on 31 December 2026. This is a spot check, not a complete theme, era and viewport matrix.

### Phase 4: Migrate and verify

- [ ] Migrate shared controls and navigation first. Migrate editorial and specialist features only as their needs justify it.
- [ ] Check affected routes in light and dark themes, all relevant eras, mobile and desktop layouts, reduced motion and forced colours.
- [ ] Use existing browser and accessibility tests for rendered behaviour. Add visual regression coverage only where it detects a material risk that existing checks do not cover.
- [ ] Remove superseded CSS and reduce legacy findings without changing intended appearance.
- [ ] Verify CSS load boundaries and Obsidian timeline compatibility.

### Phase 5: Protect policy and review efficiency

The active `Protect main` ruleset requires the `verify` status check, an up-to-date branch and resolution of review threads. It does not require approving reviews or code-owner review. The repository administrator bypass is active. Keep the existing ruleset unchanged in this PR. The maintainer should review changes to `Site/scripts/check-design.mjs`, its tests, `Site/package.json`, `Site/package-lock.json`, the colour owners, TypeScript configuration, `.github/workflows/` and `.github/scripts/`.

The repository check now extracts the design checker from the first parent of the PR merge commit and runs it against the proposed source. It then runs the proposed baseline command as before. The initial adoption PR has no base checker, so CI reports that fact and uses the proposed checker. The base checker uses the installed PR dependencies and runs within the proposed workflow. This protects against routine changes to the checker, not intentional tampering with the workflow, dependencies or repository settings. It is not a security boundary. A required workflow or protected review policy is necessary for stronger enforcement.

The `a9e7cde` build also measured 36.7 KB gzip global CSS and 56.3 KB gzip linked resources for the representative article. Record these figures before wider component migrations. All 679 unit tests passed in 4.517 seconds. The design checker took 712 ms.

- [x] Review the active default-branch ruleset and required checks.
- [x] Add execution of the base-commit design checker before the proposed baseline command.
- [ ] Verify the base-checker path after initial adoption on main.
- [ ] Establish maintainer review for changes to policy code, token owners, exception lists, type configuration and CI.
- [ ] Measure incremental lint cost and combine overlapping scans where it reduces CI time.

The checker compares the Git blob hashes of baseline files with the bytes of current files. An identical hash reuses the current scan without launching a separate `git show` process. A changed or deleted file still requires its baseline content. The hash uses the repository's object format, including SHA-256 repositories. No new dependency is required. Compare the next CI timing with the previous measurements.
- [ ] Conduct the separate test-pruning audit against observable behaviour. Remove redundant or obsolete checks only when equivalent coverage exists or the behaviour is no longer required.
- [ ] Keep checks for accessibility, interaction, theme and era compatibility. Do not replace behaviour tests with assertions about private implementation details or exact CSS text.

A phase is complete when the corresponding checks run, regressions are addressed and material exceptions are recorded. Do not mark the migration complete solely because the first lint command passes.
