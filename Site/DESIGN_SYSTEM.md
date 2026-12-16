# VISCERIUM design system

The public Codex already has token, typography, layout, navigation, accessibility and era-specific style layers. This contract formalises ownership so new UI extends that system instead of creating isolated styling islands.

## Foundations

- Colour: semantic variables in the colour-token layer. Components should not introduce repeated raw colour values when an existing semantic token describes the role.
- Typography: shared type roles for reading copy, interface text, display text and code/data.
- Spacing: use the shared `--vc-space-*` scale (4, 8, 12, 16, 24, 32, 48, 64, 96 and 128 CSS px at the default root size). Use 4–8 for related labels and icons, 12–24 for related controls, 32–48 between groups and 64–128 between page sections. Reduce editorial section spacing on mobile. Keep related items closer than unrelated items. Use space before adding a surface or border. Fluid composition and optical adjustments may depart from the scale.
- Motion: motion is optional enhancement and must obey the accessibility reduced-motion contract.
- Breakpoints: responsive behaviour should follow shared content/layout needs rather than device-brand breakpoints.
- Iconography: icons supplement labels and state; unfamiliar actions require accessible text.

## Component primitives

Prefer reusable primitives/patterns for buttons, links, badges, panels, callouts, dividers and form controls. Reuse does not require turning the Codex into a generic component library: patterns should exist because VISCERIUM uses them repeatedly.

- Geometry: reserve square corners for non-interactive panels, figures and static cards. Use `--vc-control-radius` for buttons, form fields and actionable cards. Plain text links do not need a button shape. Retain functional switch, marker and segmented-control geometry.
- Controls: target at least 44 × 44 CSS px for standalone touch actions, with 8 px separation where practical. Prefer 48 px for primary buttons. Match adjacent field and button heights. Use horizontal padding approximately twice the vertical padding.
- Forms: prefer one column with labels above fields. Limit the form width to approximately 35rem. Keep the submit action adjacent to the fields.
- Hierarchy: make the primary action clear. Use typography and spacing before nested panels or decorative labels.

## Layout and review

- Limit ordinary article prose to approximately 65–75 characters per line at a comfortable text size. Keep wide tables, figures, authored layouts, maps, graphs and timelines unconstrained.
- Use existing responsive grid utilities. Align related content to shared edges. Right-align numerical table columns where the authored data identifies them. Use tabular figures for comparable numbers.
- Review real content at 390, 768 and 1440 CSS px. Check long and short titles, missing images, empty and large lists, text zoom, light/dark themes and reader preferences. Check keyboard and touch controls. Do not use corner radius as the only indication of interactivity.

Layout reference: [Isaac's layout guide](https://x.com/isaacdsign/status/2132899493947269622).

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
