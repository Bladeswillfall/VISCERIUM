# Myrkildicary index proposal

Status: Deferred proposal. No implementation approved by this document.

## Purpose

Make the Myrkildicary useful for browsing, comparing and discovering published creatures without replacing the existing lore articles or their era-first navigation.

Reference: [PoE2 Spectre Wiki creature index](https://poe2spectrewiki.com/all-spectres-cost-type-and-locations/). Use this as inspiration for searchable creature catalogues, comparison and location-based discovery. Do not copy its data, artwork, game statistics or interface.

## Existing foundation

PR [#367](https://github.com/Bladeswillfall/VISCERIUM/pull/367) introduces shared UNIT reference cards, scale definitions and morphotype classification. Recheck its final merged state before implementation.

The Markdown notes and their frontmatter remain the source of truth. Obsidian Bases and the public Codex are views of this data. Preserve the separation between historical era Myrkildicaries and Universal material.

## Proposed first release

- Add a browsable index of published Myrkild UNIT profiles to the existing era Myrkildicary.
- Offer a compact comparison table and a gallery using existing artwork and UNIT card conventions.
- Search names and aliases. Filter by era context, Myrkild species, origin, morphotype, role, engagement, habitat and available location data.
- Sort by name and existing ordinal UNIT scales, including Threat, protection and mobility.
- Link each entry to its canonical article and show the result count.
- Distinguish unknown values from zero. Do not infer missing data or treat Threat as a game level.
- Retain the existing category navigation and ensure the index remains usable on small screens and with a keyboard.

## Later development

| View | Purpose |
| --- | --- |
| Ecology | Explore documented feeding, competition, parasitism and resource relationships. |
| Hierarchy | Explore documented influence and authority between Nadirs and other constructs. |
| Regional | Discover published constructs associated with a region, settlement or environment. |
| Media | View attributed artwork and, where available, creator-approved animations or demonstrations. |

Consider related creature collections on published regional and Nadir articles. Derive these collections from approved data rather than maintaining a second roster.

Do not infer ecology or authority from origin or Threat. Purespawn is an origin, not a rank. Preserve autonomous behaviour and uncertainty about individual relationships.

Review the existing relationship schema before proposing new properties. Add only relationships that serve a clear reader or creator need.

## Boundaries

- Do not publish private Workshop profiles, draft variants, hidden test fixtures or unapproved lore.
- Do not create empty articles to populate the index.
- Reuse the shared scale registry and published-profile eligibility rules.
- Do not add a second canonical database or a new global search provider.
- Do not assign game statistics or numerical dimensions to fill missing values.
- Use existing attribution rules for media. Missing artwork must not prevent an eligible entry from appearing.

## Review before implementation

- [ ] Confirm the final state of #367 and inspect the existing Myrkildicary indexes and Obsidian Base.
- [ ] Agree the initial filter set and views against a representative published roster.
- [ ] Check which existing properties support the proposed views and which relationships need further authoring.
- [ ] Review the design on desktop and mobile before implementing optional views.
- [ ] Test published-only eligibility, era scope, aliases, combined filters, scale sorting, missing values, keyboard access and empty results.
- [ ] Check performance with a representative large roster and document the results.

Finish the current lore work before expanding the interface. This proposal does not change publication readiness requirements for individual articles.
