# Third-Party Notices

VISCERIUM uses open-source frameworks, libraries, plugins, fonts, and development tools created and maintained by other people and organisations.

These components remain the property of their respective copyright holders and are governed by their own licence terms.

This document records the direct day-one dependencies and authoring integrations known to the repository. It does not relicense third-party material.

## Exact dependency records

Use these files as the exact version and installation records:

- `Site/package-lock.json` — public Codex, maps, graphs, timelines, search, rendering, and build dependencies;
- `Tools/obsidian-viscerium-timelines/package-lock.json` — first-party Obsidian timeline plugin dependencies;
- `Vault/.obsidian/community-plugins.json` — enabled Obsidian community-plugin identifiers;
- `Vault/System/Obsidian Plugin Profile.json` — tested Obsidian plugin versions, installation sources, and shared-setting paths; and
- `LICENSES/` — licence text and modification notices for third-party code intentionally redistributed by this repository.

Transitive package versions and SPDX licence identifiers are recorded in the relevant npm lockfile. Release and distribution checks must preserve all licence files and notices supplied by installed packages.

### Direct npm dependency declarations

The block below is maintained from the existing npm package manifests. It records each direct package's declared version constraint and the exact lifecycle-script approvals used by the strict npm install policy. Do not edit the managed block by hand; from `Site/`, run `npm run notices:update` after a dependency or lifecycle-script approval changes.

<!-- DEPENDENCIES:DIRECT:START -->
| Project | Package | Scope | Declared version |
| --- | --- | --- | --- |
| Codex (`Site/`) | `@astrojs/sitemap` | runtime | `3.7.4` |
| Codex (`Site/`) | `@astrojs/starlight` | runtime | `^0.42.8` |
| Codex (`Site/`) | `astro` | runtime | `^7.4.7` |
| Codex (`Site/`) | `cytoscape` | runtime | `3.34.3` |
| Codex (`Site/`) | `elkjs` | runtime | `0.11.1` |
| Codex (`Site/`) | `fuse.js` | runtime | `7.5.0` |
| Codex (`Site/`) | `gray-matter` | runtime | `^4.0.3` |
| Codex (`Site/`) | `leaflet` | runtime | `1.9.4` |
| Codex (`Site/`) | `leaflet.control.layers.tree` | runtime | `1.2.0` |
| Codex (`Site/`) | `moment` | runtime | `2.31.0` |
| Codex (`Site/`) | `starlight-changelogs` | runtime | `^0.7.1` |
| Codex (`Site/`) | `starlight-links-validator` | runtime | `^0.27.0` |
| Codex (`Site/`) | `starlight-scroll-to-top` | runtime | `^2.0.0` |
| Codex (`Site/`) | `starlight-tags` | runtime | `^2.0.0` |
| Codex (`Site/`) | `starlight-telescope` | runtime | `^2.0.0` |
| Codex (`Site/`) | `vis-data` | runtime | `8.0.6` |
| Codex (`Site/`) | `vis-timeline` | runtime | `8.5.6` |
| Codex (`Site/`) | `xss` | runtime | `1.0.15` |
| Codex (`Site/`) | `@astrojs/check` | development | `0.9.12` |
| Codex (`Site/`) | `@axe-core/playwright` | development | `4.13.0` |
| Codex (`Site/`) | `@playwright/test` | development | `1.64.1` |
| Codex (`Site/`) | `@types/leaflet` | development | `1.9.22` |
| Codex (`Site/`) | `@typescript-eslint/parser` | development | `8.74.0` |
| Codex (`Site/`) | `astro-eslint-parser` | development | `3.2.0` |
| Codex (`Site/`) | `css-tree` | development | `3.2.1` |
| Codex (`Site/`) | `eslint` | development | `10.15.0` |
| Codex (`Site/`) | `eslint-plugin-astro` | development | `3.2.3` |
| Codex (`Site/`) | `postcss` | development | `8.5.35` |
| Codex (`Site/`) | `typescript` | development | `6.0.3` |
| Obsidian timelines plugin | `moment` | runtime | `2.31.0` |
| Obsidian timelines plugin | `vis-data` | runtime | `8.0.4` |
| Obsidian timelines plugin | `vis-timeline` | runtime | `8.5.4` |
| Obsidian timelines plugin | `esbuild` | development | `^0.28.2` |
| Obsidian timelines plugin | `obsidian` | development | `^1.16.0` |

#### Approved npm lifecycle scripts

These exact package/version entries are permitted to run install lifecycle scripts under the repository strict allowlist policy.

| Project | Package/version | Lifecycle script |
| --- | --- | --- |
| Codex (`Site/`) | `esbuild@0.28.1` | approved |
| Codex (`Site/`) | `fsevents@2.3.2` | approved |
| Codex (`Site/`) | `fsevents@2.3.3` | approved |
| Obsidian timelines plugin | `esbuild@0.28.2` | approved |
<!-- DEPENDENCIES:DIRECT:END -->

The lockfiles remain authoritative for exact resolved and transitive versions. The human-authored sections below remain authoritative for why a component is used and for licence, attribution, modification, and redistribution obligations.

## Public Codex and build stack

| Component | Role in VISCERIUM | Upstream licence |
| --- | --- | --- |
| [Astro](https://github.com/withastro/astro) and official `@astrojs/*` integrations | Static site framework, Markdown, MDX, and sitemap integrations | MIT |
| [Starlight](https://github.com/withastro/starlight) | Documentation-site shell and content framework | MIT |
| `starlight-changelogs` | Changelog presentation | MIT |
| `starlight-links-validator` | Build-time validation of internal Starlight links | MIT |
| `starlight-scroll-to-top` | Scroll-to-top interface | MIT |
| `starlight-tags` | Tag pages and tag navigation | MIT |
| `starlight-telescope` | Public search integration | MIT |
| [Cytoscape.js](https://github.com/cytoscape/cytoscape.js) (`cytoscape`) | Relationship and graph visualisation | MIT |
| [ELK.js](https://github.com/kieler/elkjs/tree/0.11.1) | Orthogonal hierarchical graph layout | EPL-2.0 |
| [Leaflet](https://github.com/Leaflet/Leaflet) (`leaflet`) | Public interactive maps | BSD-2-Clause |
| [Leaflet type definitions](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/leaflet) (`@types/leaflet`) | TypeScript declarations for Leaflet used by Astro Check | MIT |
| [Leaflet.Control.Layers.Tree](https://github.com/jjimenezshaw/Leaflet.Control.Layers.Tree) (`leaflet.control.layers.tree`) | Hierarchical map-layer controls | BSD-3-Clause |
| [vis-timeline](https://github.com/visjs/vis-timeline) | Interactive timeline rendering | Apache-2.0 OR MIT |
| [xss](https://github.com/MoeKit/xss) | Sanitises rendered HTML in article previews | MIT |
| [vis-data](https://github.com/visjs/vis-data) | Shared timeline data sets for the Codex and Obsidian plugin | Apache-2.0 OR MIT |
| [Moment.js](https://github.com/moment/moment) (`moment`) | Timeline date handling using the separately installed patched dependency | MIT |
| [Fuse.js](https://github.com/krisk/Fuse.js) (`fuse.js`) | Fuzzy search | Apache-2.0 |
| [gray-matter](https://github.com/jonschlinkert/gray-matter) | Markdown frontmatter parsing | MIT |
| [Playwright](https://github.com/microsoft/playwright) (`@playwright/test`) | Browser and interface testing | Apache-2.0 |
| [axe-core Playwright](https://github.com/dequelabs/axe-core-npm) (`@axe-core/playwright`) | Automated accessibility testing of the public Codex | MPL-2.0 |
| [Astro Check](https://github.com/withastro/astro/tree/main/packages/language-tools/astro-check) (`@astrojs/check`) | Astro and TypeScript diagnostics during site validation | MIT |
| [TypeScript](https://github.com/microsoft/TypeScript) (`typescript`) | TypeScript compiler API used by Astro Check | Apache-2.0 |
| [ESLint](https://github.com/eslint/eslint) (`eslint`) | Complexity and correctness checks for repository source | MIT |
| [ESLint Plugin Astro](https://github.com/ota-meshi/eslint-plugin-astro) (`eslint-plugin-astro`) | Astro frontmatter, templates and client-script linting | MIT |
| [Astro ESLint parser](https://github.com/ota-meshi/astro-eslint-parser) (`astro-eslint-parser`) | Parses Astro templates for design checks | MIT |
| [CSSTree](https://github.com/csstree/csstree) (`css-tree`) | Tokenises CSS values for design checks | MIT |
| [PostCSS](https://github.com/postcss/postcss) (`postcss`) | Parses CSS for the design-system checks | MIT |
| [TypeScript ESLint parser](https://github.com/typescript-eslint/typescript-eslint) (`@typescript-eslint/parser`) | Parse TypeScript source directly for ESLint | MIT |
| [esbuild](https://github.com/evanw/esbuild) | First-party Obsidian plugin bundling | MIT |
| [Obsidian API](https://github.com/obsidianmd/obsidian-api) | Type definitions and API surface for first-party plugins | MIT |

ELK.js 0.11.1 is used without changes to upstream source. The [corresponding source](https://github.com/kieler/elkjs/tree/0.11.1) and [Eclipse Public License 2.0](Site/public/licenses/elkjs-EPL-2.0.md) are available with the Codex distribution.

The direct package list and current version constraints are defined in `Site/package.json` and `Tools/obsidian-viscerium-timelines/package.json` and mirrored into the managed declaration block above.

## Obsidian application

[Obsidian](https://obsidian.md/) is the creator workspace used with the VISCERIUM vault.

The Obsidian desktop and mobile applications are not distributed or relicensed by this repository. Users obtain Obsidian separately under Obsidian's own terms.

References to Obsidian, its interface, and its plugin API do not imply endorsement or affiliation.

## Obsidian community plugins

The repository records plugin IDs, tested versions, and selected shared settings needed to reproduce the creator environment.

Ordinary third-party plugin executables, styles, manifests, workers, binaries, maps, and caches are excluded by `.gitignore`. Users obtain those files from the upstream project or the Obsidian community-plugin service.

Selected `data.json` files remain tracked when they define an intentional VISCERIUM workflow. They are configuration, not a redistribution of the upstream plugin implementation.

| Plugin | Creator or maintainer | Upstream licence |
| --- | --- | --- |
| [Image Converter](https://community.obsidian.md/plugins/image-converter) | xRyul | MIT |
| [Editing Toolbar](https://community.obsidian.md/plugins/editing-toolbar) | pkm-er / cumany | MPL-2.0 |
| [Breadcrumbs](https://community.obsidian.md/plugins/breadcrumbs) | Michael Porter; originally SkepticMystic | MIT |
| [Templater](https://community.obsidian.md/plugins/templater-obsidian) | SilentVoid13; maintained by Zachatoo | AGPL-3.0 |
| [Auto-Properties](https://community.obsidian.md/plugins/auto-properties) | Aaron Gillespie | MIT |
| [Metadata Menu](https://community.obsidian.md/plugins/metadata-menu) | mdelobelle | MIT |
| [MySnippets](https://community.obsidian.md/plugins/mysnippets-plugin) | Chetachi | MPL-2.0 |
| [StoryLine](https://community.obsidian.md/plugins/storyline) | Jan Sandström | MIT |
| [Daily Activity](https://community.obsidian.md/plugins/daily-activity) | Trevor Rydalch / trydalch | No licence file published upstream; runtime is installed separately and is not redistributed here |
| [Journal Bases](https://github.com/dsebastien/obsidian-journal-base) | Sébastien Dubois / dsebastien | MIT |
| [Iconic](https://community.obsidian.md/plugins/iconic) | Holo / gfxholo | MIT-0; bundled icon and Unicode resources have separate notices upstream |
| [TTRPG Tools - Maps](https://community.obsidian.md/plugins/zoom-map) | Johannes Schwartz / Jareika | MIT |
| [Xyl's Starmap](https://community.obsidian.md/plugins/xyls-starmap) | xylhazlhztarr | CC BY-NC-ND 4.0 reported by community directories; check upstream before redistributing or embedding code |
| [Advanced Tables](https://community.obsidian.md/plugins/table-editor-obsidian) | Tony Grosinger | GPL-3.0 |
| [Chronos Timeline](https://community.obsidian.md/plugins/chronos) | Claire Froelich / clairefro | MIT |
| [Dataview](https://github.com/blacksmithgu/obsidian-dataview) | blacksmithgu and contributors | MIT |
| [Obsidian Git](https://community.obsidian.md/plugins/obsidian-git) | Vinzent; originally denolehov | MIT |
| [Importer](https://community.obsidian.md/plugins/obsidian-importer) | Obsidian and contributors | MIT |
| [Style Settings](https://community.obsidian.md/plugins/obsidian-style-settings) | mgmeyers / obsidian-community | GPL-3.0 |
| [Harper](https://community.obsidian.md/plugins/harper) | Automattic and Harper contributors | Apache-2.0 |
| [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) | Liam Cain | MIT |

### First-party VISCERIUM plugins

The following original VISCERIUM plugin code is licensed under `LICENSE-CODE.md`:

- VISCERIUM Timelines;
- VISCERIUM Creator Tools;
- VISCERIUM Layout Tools;
- VISCERIUM Image Tools, where original source or runtime files are present; and
- VISCERIUM Journal Tools.

These plugins use the Obsidian API under its MIT licence. The first-party MIT licence does not grant rights to VISCERIUM Lore or creative assets processed by those plugins.

## Fonts

The Codex typography uses open font families under the SIL Open Font License 1.1. The creator vault also bundles a renamed, subset derivative of Lora for offline reading and writing:

| Font family | Copyright project | Licence |
| --- | --- | --- |
| [Cinzel](https://github.com/googlefonts/Cinzel) | Cinzel project authors | OFL-1.1 |
| [Nothing You Could Do](https://fonts.google.com/specimen/Nothing+You+Could+Do) | Kimberly Geswein / Nothing You Could Do project | OFL-1.1 |
| [Source Serif 4](https://github.com/adobe-fonts/source-serif) | Adobe and Source Serif project authors | OFL-1.1 |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) | Atkinson Hyperlegible Next Project Authors | OFL-1.1 |
| [IBM Plex Sans](https://github.com/IBM/plex) (specialist ENTROPY artefact typography) | IBM and IBM Plex project authors | OFL-1.1 |
| [IBM Plex Mono](https://github.com/IBM/plex) | IBM and IBM Plex project authors | OFL-1.1 |
| [Eagle Lake](https://github.com/google/fonts/tree/ff5f6bca9517e1875f133deba6cc680c1212a936/ofl/eaglelake) | Eagle Lake project authors | OFL-1.1 |
| [Fondamento](https://github.com/google/fonts/tree/ff5f6bca9517e1875f133deba6cc680c1212a936/ofl/fondamento) | Fondamento project authors | OFL-1.1 |
| [IM Fell English](https://github.com/google/fonts/tree/ff5f6bca9517e1875f133deba6cc680c1212a936/ofl/imfellenglish) | IM Fell English project authors | OFL-1.1 |
| [Jim Nightshade](https://github.com/google/fonts/tree/ff5f6bca9517e1875f133deba6cc680c1212a936/ofl/jimnightshade) | Jim Nightshade project authors | OFL-1.1 |
| Viscerium Reading Serif (derived from [Lora](https://github.com/cyrealtype/Lora-Cyrillic)) | Lora Project Authors | OFL-1.1 |

Atkinson Hyperlegible Next is the default Codex interface face. The two self-hosted variable WOFF2 files in `Site/public/fonts/versioned/atkinson-hyperlegible-next/` are unmodified upstream files from [commit `7925f50`](https://github.com/googlefonts/atkinson-hyperlegible-next/tree/7925f50f649b3813257faf2f4c0b381011f434f1). The original licence is retained in `Site/public/fonts/atkinson-hyperlegible-next/OFL.txt` and in [`LICENSES/OFL-1.1-Atkinson-Hyperlegible-Next.txt`](LICENSES/OFL-1.1-Atkinson-Hyperlegible-Next.txt).

`Viscerium Reading Serif` is a VISCERIUM-specific WOFF2 derivative of Lora. The upstream family reserves the name `Lora`, so these modified subsets use a different primary family name. See [`LICENSES/OFL-1.1-Lora.txt`](LICENSES/OFL-1.1-Lora.txt) and [`LICENSES/Viscerium-Reading-Serif-NOTICE.md`](LICENSES/Viscerium-Reading-Serif-NOTICE.md).

The remaining Codex and artefact families use unmodified WOFF2 webfont subsets from [Fontsource font-files commit `9f927e7`](https://github.com/fontsource/font-files/tree/9f927e70df154cfe78cef6f2f0bc83a00db36ea0/fonts). The vendored files are in `Site/public/fonts/versioned/`. Each binary matches the Git blob hash at that revision. The local filenames contain a prefix of that hash for cache invalidation. VISCERIUM does not modify or rename the embedded fonts.

The original family licences from [Google Fonts commit `ff5f6bc`](https://github.com/google/fonts/tree/ff5f6bca9517e1875f133deba6cc680c1212a936/ofl) remain in `Site/public/fonts/<family>/OFL.txt`. Where the Fontsource distribution includes different licence text, `OFL-Fontsource.txt` retains that text as well. These are the web distributions, not a byte-for-byte conversion of the full upstream TrueType sources.

Font names, reserved font names, copyright notices, and licence files must be preserved as required by the respective font packages.

## External marks and assets

The local `Site/public/icons/fauna.svg` is the unmodified [Font Awesome Free 6.7.2 solid paw glyph](https://fontawesome.com/icons/paw?f=classic&s=solid), copyright 2024 Fonticons, Inc., under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only the local filename changes. The original SVG licence comment is retained.

| Asset | Role in VISCERIUM | Upstream licence |
| --- | --- | --- |
| [Brainmade mark](https://brainmade.org/) | Human-authorship mark displayed in the public Codex and referenced by the content-production policy | CC0-1.0 |
| [Human Made mark by HINOKODO](https://hinokodo.itch.io/human-made) | Displayed only on image attribution records explicitly marked as human-made | Permission for personal and commercial use, subject to no AI-generated creative content in the marked work and no repackaging or resale of the icon pack |

The redistributed `Site/public/assets/policies/brainmade.svg` is the upstream white SVG logo. The Codex uses it as a monochrome CSS mask without modifying the source artwork.

`Site/public/assets/attribution/human-made.svg` restores the previously used HINOKODO SVG unchanged. It links to the creator's page and appears only when an artwork sidecar declares `humanMade: true`. The mark is not offered as an icon pack.

## Services and platforms

VISCERIUM also integrates with or deploys through services such as GitHub, Cloudflare Pages, Giscus, Resend, Turnstile, Webmention.io, and optional analytics providers.

Use of a service is governed by that provider's terms. A service integration is not an open-source dependency and does not imply sponsorship or endorsement.

## Trademarks

Astro, Starlight, Obsidian, GitHub, Cloudflare, Leaflet, Cytoscape, Playwright, and other product or project names may be trademarks of their respective owners.

Their use here is descriptive attribution only.

## Automated coverage checks

The repository checks that:

- the managed direct-dependency declaration matches the current `package.json` files, including declared version constraints;
- the managed lifecycle-script approval table matches the exact `allowScripts` entries in the npm package manifests;
- every direct `Site/package.json` dependency is still named or explicitly covered in the human-authored attribution sections outside the managed dependency block; and
- every enabled non-first-party Obsidian plugin is represented here.

These checks prevent silent dependency and attribution drift, but they do not replace a complete release audit of transitive dependencies and distributed artefacts.

## Maintenance rule

Run `npm run notices:update` from `Site/` after any dependency declaration or approved lifecycle-script entry changes, then review and commit the resulting `THIRD_PARTY_NOTICES.md` change. CI runs `npm run notices:check` and fails when the managed block is stale.

Also update the human-authored attribution sections when any of these changes occurs:

1. Add or remove a direct npm dependency.
2. Change what a third-party dependency is used for or change its licence.
3. Commit a third-party plugin bundle or source file.
4. Add a font, icon set, map library, graph library, or timeline library.
5. Fork or modify third-party code.
6. Prepare a source or binary distribution outside the normal GitHub and Cloudflare workflows.

A direct dependency version-only change does not require duplicating the version manually in the human-authored tables; the managed declaration block records it from the package manifest. Any corresponding licence, attribution, behaviour, or redistribution change still requires human review.

Update `Vault/System/Obsidian Plugin Profile.json` after a tested plugin upgrade.

A complete release audit must inspect the installed dependency tree and preserve every licence, notice, attribution, and source-availability obligation required by the versions being distributed.
