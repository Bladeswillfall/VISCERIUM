# Changelog

All notable changes to the VISCERIUM Codex and related creator tools are recorded here.

This file uses [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) so Starlight Changelogs can generate the `/releases/` pages.

The entries from 31 July to 1 December 2026 were reconstructed from merged GitHub pull requests. Their dates are **UTC merge dates**, not independently verified production deployment dates. These retrospective version labels group completed work; they do not claim that matching GitHub Releases or deployments occurred on those dates. The original 8 and 10 July entries are retained as authored.

## [Unreleased]

### Added

- Added the creator-reviewed, AI-assisted Upyr article to the CITADEL Myrkildicary for Obsidian UNIT card testing ([#374](https://github.com/Bladeswillfall/VISCERIUM/pull/374)).

- Replaced the relationship hierarchy layout with ELK and use its orthogonal routes for automatically laid-out article schematics. The network layout remains available.

- Embedded relationship diagrams can link selected nodes to Codex articles with standard article previews.

- Added an inline developmental relationship tree to the Myrkild article, using the existing graph renderer and a Markdown source diagram compatible with Obsidian.
- Show glossary-backed UNIT ratings and comparative scale references in Storyteller view for articles with a published unit profile.

- Added UNIT reference cards to article sidebars for published unit and entity profiles, using the article's existing artwork and preserving its reference fields and contents navigation.

- Added The Archive, an automatically populated artwork mosaic and artifact index with category, era and creator filters. Artwork retains its original proportions and links to its attribution record.

- Added external website indicators to Codex prose and component-authored text links, with accessible destination labels.

- Extended article previews to lore links across Codex content, with five-line compact descriptions. Glossary definitions for article-backed terms now use existing article frontmatter; standalone definitions are maintained in Vault/Glossary.md.

- Added reusable glossary variables with dictionary-style tooltips, optional pronunciation and grammatical fields, a searchable glossary and an authoring guide, with examples in the Resonance and Muld articles.

- Added compact previews for linked lore, with optional artwork and a floating article reader. Readers can expand, pin or move the reader without leaving the current article. Reader Settings can disable previews. Maximising opens a focused reading layout with article artwork and reference details. Scroll-edge fades indicate more content in the reader.

- Replaced the default interface sans-serif with self-hosted Atkinson Hyperlegible Next, retaining the separate dyslexia-friendly reading preset and specialist typefaces.

- Added an optional site-wide dyslexia-friendly reading preset, a keyboard shortcut reference and opt-in single-key navigation. Reader choices stay on the device.

- Added era, category and article-type search filters and automatically generated related reading based on existing lore references, tags and categories. Styled the search controls to match the Codex in both themes.

- Added interactive Atlas regions, article previews and a reader-controlled cartographic overlay with era-themed markers, including tactile SMOG plotting pins and provisional CITADEL ink symbols ([#320](https://github.com/Bladeswillfall/VISCERIUM/pull/320)).

### Changed

- Refined the CITADEL Lore and Storyteller tabs with overlapping matte faces, a continuous era-coloured dividing line and softer shadows matching article quotations ([#376](https://github.com/Bladeswillfall/VISCERIUM/pull/376)).

- Renamed the planet Errack to Harth and the continent Zanbara to Zambora. Added glossary entries for the world and its continents, including phonetic pronunciations ([#362](https://github.com/Bladeswillfall/VISCERIUM/pull/362)).

- Standardised ordinary Codex and timeline action buttons at a half-rem corner radius while retaining square fields and intentional pills. Consolidated shared stylesheet values.

- Reorganised the Codex sidebar with Start Here at the top, Interyears under Eras, cultural calendars under Calendar, and site information separated from lore navigation.

- Highlight connected entities and relationships on hover or keyboard navigation in the relationship explorer. Selection stays visible after the pointer leaves.

- Relationship network filters retain entity positions when the complete network layout is available, so filtering does not rearrange the graph.

- Refined the open sidebar with a black navigation background in both themes, progressively lighter greys on hover and slower fade-out.

- Simplified public Codex copy and navigation labels. Removed timeline demonstration prose from lore, developer-facing calendar and Atlas explanations, and unavailable support channels.

### Fixed

- Preserve keyboard focus on manuscript annotations when the page layout is recalculated.

- Removed unwanted spacing inside era-primer map artwork links so the maps fill their frames edge-to-edge ([#365](https://github.com/Bladeswillfall/VISCERIUM/pull/365)).

- Serve Codex and artefact fonts from the site instead of sending browser requests to Google Fonts.

- Avoid creating a persistent Kudos visitor identifier when a reader only views the public appreciation count.

- Reserve the mobile relationship graph space while it loads so the relationship list does not jump down the page.

- Restored the search control when the search index or scope metadata stalls, so readers can retry.

- Prevented redundant article previews on article cards while retaining previews on ordinary article links.

- Preserved concurrent creator checklist edits and analytics retry recovery, bounded comment link-safety caching, and patched vulnerable tooling dependencies.
- Consolidated image attribution helpers, deferred unused sidebar indexing and expanded complexity checks to Astro and TypeScript source.

- Stabilised search filter touch-target sizing and narrow Start Here map artwork; updated the CITADEL Atlas navigation check for published markers.

- Kept Atlas map tiles, pins and borders aligned across resolution changes, preserved readable article details throughout entry motion, and allowed popup auto-panning near map edges ([#320](https://github.com/Bladeswillfall/VISCERIUM/pull/320)).

## [0.20.0] - 2026-12-01

### Added in 0.20.0

- Added a collapsible file tree to the VISCERIUM Index page. The Tree view follows the published lore folder hierarchy and sidebar order, with links to authored category and era pages ([#319](https://github.com/Bladeswillfall/VISCERIUM/pull/319)).
- Added a permanent alphabetical index of published lore with era identifiers. It includes unlinked articles and works without JavaScript ([#319](https://github.com/Bladeswillfall/VISCERIUM/pull/319)).

### Changed in 0.20.0

- Replaced the World Graph page with the VISCERIUM Index page at `/index/`. The interactive Network view remains available, and the former `/graph/` URL redirects to the Index ([#319](https://github.com/Bladeswillfall/VISCERIUM/pull/319)).
- Updated sidebar, footer and 404 navigation to use Index. The Index excludes generated category lists, tag archives, images, maps, calendars, timelines, drafts and administrative pages ([#319](https://github.com/Bladeswillfall/VISCERIUM/pull/319)).

### Removed in 0.20.0

- Removed the outdated artwork replacement disclaimer from the Okse Dominion, Krass Dominion and Kingdom of Satol articles. Artwork attribution and licensing remain unchanged ([#316](https://github.com/Bladeswillfall/VISCERIUM/pull/316)).

### Fixed in 0.20.0

- Prevented cached exploration pages from loading outdated header assets after a rebuild ([#319](https://github.com/Bladeswillfall/VISCERIUM/pull/319)).

## [0.19.3] - 2026-11-29

### Fixed in 0.19.3

- Fixed the Resonance sidebar to display its five variants as individual article links ([#318](https://github.com/Bladeswillfall/VISCERIUM/pull/318)).

## [0.19.2] - 2026-11-28

### Added in 0.19.2

- Published Resonance, a Universal lore article about attunement to the Wyrdweave, its five variants and their limitations. It includes two illustrations by Elias Vail with linked attribution records ([#317](https://github.com/Bladeswillfall/VISCERIUM/pull/317)).

### Changed in 0.19.2

- Applied consistent title and major-section icons to published lore articles, maps, policies and creator statements. Added a licensed wildlife icon ([#315](https://github.com/Bladeswillfall/VISCERIUM/pull/315)).
- Centred diamond list markers in the article list gutter and on the first text line ([#315](https://github.com/Bladeswillfall/VISCERIUM/pull/315)).
- Moved major section icons into the desktop article gutter, with inline icons on narrower screens ([#315](https://github.com/Bladeswillfall/VISCERIUM/pull/315)).
- Removed the forced desktop table-of-contents link indentation override ([#315](https://github.com/Bladeswillfall/VISCERIUM/pull/315)).
- Standardised heading icon alignment and fixed-width slots by heading level, retaining the desktop article gutter ([#317](https://github.com/Bladeswillfall/VISCERIUM/pull/317)).
- Reduced Atlas tile cache validation work during local builds and serialised concurrent tile generation ([#317](https://github.com/Bladeswillfall/VISCERIUM/pull/317)).
- Reduced repeated vault scans when assigning continuity entity IDs in Creator Tools ([#317](https://github.com/Bladeswillfall/VISCERIUM/pull/317)).

### Fixed in 0.19.2

- Restored focus after exploration search and mobile inspectors, announced Relationship and Atlas search results, and labelled exploration groups. Respected reduced motion when centring relationship nodes or searching and resetting Atlas ([#312](https://github.com/Bladeswillfall/VISCERIUM/pull/312)).
- Kept relationship article links visible and keyboard accessible after the graph loads, including in mobile focus mode and after phone rotation. Kept mobile graph controls beside the canvas ([#312](https://github.com/Bladeswillfall/VISCERIUM/pull/312)).
- Prevented disconnected World Graph groups from overlapping by reserving space for each group's size ([#312](https://github.com/Bladeswillfall/VISCERIUM/pull/312)).
- Recovered abandoned Atlas tile cache locks after interrupted builds and improved the Resonance range diagram contrast in light mode ([#317](https://github.com/Bladeswillfall/VISCERIUM/pull/317)).
- Made dedicated timeline canvases respond to browser height and removed duplicate timeline page headings. Article embeds retain their original sizing ([#314](https://github.com/Bladeswillfall/VISCERIUM/pull/314)).

## [0.19.1] - 2026-11-20

### Added in 0.19.1

- Added the Kingdom of Satol flag to its CITADEL nation article and era power card, with a linked attribution page crediting Jake Saunders ([#309](https://github.com/Bladeswillfall/VISCERIUM/pull/309)).

## [0.19.0] - 2026-11-19

### Added in 0.19.0

- Added the Republic of Askalia flag to its CITADEL article and era power card, with a linked attribution page crediting Jake Saunders ([#308](https://github.com/Bladeswillfall/VISCERIUM/pull/308)).
- Published the first pass of the Tpr. Bailey Pittman ENTROPY article, with provisional artwork ([#161](https://github.com/Bladeswillfall/VISCERIUM/pull/161)).
- Added site-wide attribution pages for managed Codex artwork, with automatic Obsidian sidecars and links from article images and Atlas maps. Unknown provenance fields display Not recorded ([#161](https://github.com/Bladeswillfall/VISCERIUM/pull/161)).

### Changed in 0.19.0

- Applied automatic H3 subsection indentation and nested H4+ content in ordinary Codex articles. Custom layouts and existing authored indents remain unchanged ([#307](https://github.com/Bladeswillfall/VISCERIUM/pull/307)).

## [0.18.1] - 2026-10-15

### Changed in 0.18.1

- Retired the broad Ion theme stylesheet, scoped Markdown card styling and consolidated article headings and navigation styles ([#279](https://github.com/Bladeswillfall/VISCERIUM/pull/279)).
- Moved calendar authoring instructions into the repository guide, leaving the public Okse Calendar page focused on the calendar itself ([#278](https://github.com/Bladeswillfall/VISCERIUM/pull/278)).

### Fixed in 0.18.1

- Restored navigation and relationship exploration without JavaScript. Repaired tablet article contents and reader controls. Kept mobile era descriptions and footer text readable ([#278](https://github.com/Bladeswillfall/VISCERIUM/pull/278)).
- Restored the Codex's subtle grain texture using the committed noise image ([#278](https://github.com/Bladeswillfall/VISCERIUM/pull/278)).

## [0.18.0] - 2026-10-12

### Added in 0.18.0

- Added the HINOKODO Human Made mark and an authorship statement to explicitly verified artwork attribution pages ([#259](https://github.com/Bladeswillfall/VISCERIUM/pull/259)).
- Added a World Anvil discussion archive pilot to Okse Dominion, with dated attribution, source links and editorial summaries where republication permission is missing ([#260](https://github.com/Bladeswillfall/VISCERIUM/pull/260)).
- Added source-specific WorldAnvil contributor credits, checked-in Solacon avatars and a WA provenance mark beside legacy contributor roles ([#261](https://github.com/Bladeswillfall/VISCERIUM/pull/261)).

## [0.17.1] - 2026-10-08

### Changed in 0.17.1

- Prepared GitHub Actions to deploy the cached production artifact directly to the existing Cloudflare Pages project, with a fallback until credentials are configured ([#239](https://github.com/Bladeswillfall/VISCERIUM/pull/239)).
- Reduced pull-request CI to relevant checks. Content-only changes build without browser suites, feature code selects related Chromium specs, and duplicate Axe and cross-browser graph jobs no longer block PRs ([#244](https://github.com/Bladeswillfall/VISCERIUM/pull/244)).
- Made direct Cloudflare Pages uploads opt-in through a repository variable. Uploads fail if enabled without credentials ([#246](https://github.com/Bladeswillfall/VISCERIUM/pull/246)).

### Removed in 0.17.1

- Removed redundant legacy NEARSIGHT and SMOG rasters from `Vault/maps/`, preserving their identical canonical sources in `Vault/Assets/Maps/` ([#258](https://github.com/Bladeswillfall/VISCERIUM/pull/258)).

### Fixed in 0.17.1

- Restored coverage of individual browser and accessibility test edits and scheduled a weekly complete Chromium and Axe audit ([#245](https://github.com/Bladeswillfall/VISCERIUM/pull/245)).

## [0.17.0] - 2026-10-07

### Added in 0.17.0

- Added opt-in Stub notices for short published articles, with a direct GitHub contribution link ([#230](https://github.com/Bladeswillfall/VISCERIUM/pull/230)).

### Changed in 0.17.0

- Replaced the Human Made authorship mark with the CC0 Brainmade mark across the Codex footer, content-production policy and repository badge ([#235](https://github.com/Bladeswillfall/VISCERIUM/pull/235)).
- Split Chromium browser checks across two CI shards and limited the enabled-contact fixture rebuild to contact-sensitive changes ([#238](https://github.com/Bladeswillfall/VISCERIUM/pull/238)).

## [0.16.1] - 2026-10-06

### Changed in 0.16.1

- Enabled Astro's experimental incremental static-build cache for VISCERIUM-owned dynamic routes. Moved Atlas and responsive-image caches into Cloudflare's persisted Astro cache. Skipped duplicate validation during Cloudflare builds and replaced post-merge full CI with a cache-seeding build on main ([#233](https://github.com/Bladeswillfall/VISCERIUM/pull/233)).

## [0.16.0] - 2026-10-02

### Added in 0.16.0

- Added reusable era-themed artifacts and anchored marginalia, including accessible CITADEL manuscript pagination ([#217](https://github.com/Bladeswillfall/VISCERIUM/pull/217)).
- Added seven Elias Vail WebP cell illustrations to Myrkild, with contour wrapping and linked artwork attribution pages ([#220](https://github.com/Bladeswillfall/VISCERIUM/pull/220)).

### Changed in 0.16.0

- Increased the homepage Recent Articles grid limit from 6 to 36 entries ([#224](https://github.com/Bladeswillfall/VISCERIUM/pull/224)).
- Restored ordinary Myrkild strain prose and removed cell-image margins ([#220](https://github.com/Bladeswillfall/VISCERIUM/pull/220)).

### Fixed in 0.16.0

- Kept explicitly included inter-era events visible on the super timeline at wide zoom levels, including their article links ([#222](https://github.com/Bladeswillfall/VISCERIUM/pull/222)).

## [0.15.0] - 2026-10-01

### Added in 0.15.0

- Added a responsive homepage Recent Articles carousel with era-themed placeholders, an expandable grid and mouse drag scrolling ([#197](https://github.com/Bladeswillfall/VISCERIUM/pull/197)).

### Changed in 0.15.0

- Made Overview-only sidebar folders link directly to their article and reduced emphasis on folders without other published articles ([#180](https://github.com/Bladeswillfall/VISCERIUM/pull/180)).

### Removed in 0.15.0

- Removed the standalone What's New page and its homepage link. The Recent Articles carousel and public feeds remain available ([#197](https://github.com/Bladeswillfall/VISCERIUM/pull/197)).

## [0.14.1] - 2026-09-30

### Changed in 0.14.1

- Updated release notes with colour-coded change labels and clearer date and version layouts ([#190](https://github.com/Bladeswillfall/VISCERIUM/pull/190)).

### Fixed in 0.14.1

- Corrected British English release-date formatting ([#190](https://github.com/Bladeswillfall/VISCERIUM/pull/190)).

## [0.14.0] - 2026-09-28

### Added in 0.14.0

- Published SMOG and NEARSIGHT Atlas maps, with links and previews on their era pages ([#181](https://github.com/Bladeswillfall/VISCERIUM/pull/181)).
- Added ASTU, TCSC and Krass Dominion flag artwork to the relevant lore pages ([#182](https://github.com/Bladeswillfall/VISCERIUM/pull/182)).
- Added responsive era map artwork to Start Here and kept ENTROPY's original illustration ([#185](https://github.com/Bladeswillfall/VISCERIUM/pull/185)).
- Added transparent VISCERIUM favicons, app icons and social-sharing previews ([#184](https://github.com/Bladeswillfall/VISCERIUM/pull/184)).

### Fixed in 0.14.0

- Restored the Krass Dominion flag on CITADEL power cards ([#183](https://github.com/Bladeswillfall/VISCERIUM/pull/183)).

## [0.13.0] - 2026-09-24

### Added in 0.13.0

- Centralised Obsidian's creator entry points, including the Home creation controls ([#174](https://github.com/Bladeswillfall/VISCERIUM/pull/174)).
- Added connected editorial tools for article relationships, Atlas placement and chronology inside Obsidian ([#179](https://github.com/Bladeswillfall/VISCERIUM/pull/179)).

## [0.12.8] - 2026-09-23

### Fixed in 0.12.8

- Aligned the Rauthrbak Min regression test with its private-draft status; public references remain unlinked ([#176](https://github.com/Bladeswillfall/VISCERIUM/pull/176)).

## [0.12.7] - 2026-09-21

### Changed in 0.12.7

- Limited World Graph to published articles and improved the layout of disconnected groups ([#167](https://github.com/Bladeswillfall/VISCERIUM/pull/167)).
- Reduced repeated page CSS and shared more layout code across Support, Contact and Start Here ([#126](https://github.com/Bladeswillfall/VISCERIUM/pull/126)).
- Prepared an unpublished language-menu control for future translations; English remains the only live locale ([#147](https://github.com/Bladeswillfall/VISCERIUM/pull/147)).
- Added a creator-only audit for outstanding CITADEL lore migration and naming conflicts ([#116](https://github.com/Bladeswillfall/VISCERIUM/pull/116)).

### Fixed in 0.12.7

- Repaired canonical Okse links and removed public links to the private Rauthrbak Min draft ([#149](https://github.com/Bladeswillfall/VISCERIUM/pull/149)).
- Updated a vulnerable dependency, restored the tracked development-variable example and stabilised World Graph browser tests ([#170](https://github.com/Bladeswillfall/VISCERIUM/pull/170), [#169](https://github.com/Bladeswillfall/VISCERIUM/pull/169), [#171](https://github.com/Bladeswillfall/VISCERIUM/pull/171)).

## [0.12.6] - 2026-09-17

### Changed in 0.12.6

- Refreshed the GitHub README banner, heading and status badges ([#164](https://github.com/Bladeswillfall/VISCERIUM/pull/164)).

## [0.12.5] - 2026-09-16

### Changed in 0.12.5

- Expanded Valenheim's CITADEL lore and indented its subsections for easier reading ([#157](https://github.com/Bladeswillfall/VISCERIUM/pull/157), [#160](https://github.com/Bladeswillfall/VISCERIUM/pull/160)).
- Aligned page content, Community and footer layouts on wide screens and expanded World Graph's desktop layout ([#162](https://github.com/Bladeswillfall/VISCERIUM/pull/162)).
- Removed redundant Overview links from the left sidebar while keeping category pages accessible ([#163](https://github.com/Bladeswillfall/VISCERIUM/pull/163)).
- Clarified repository structure and moved maintained first-party Obsidian plugin sources into Tools ([#158](https://github.com/Bladeswillfall/VISCERIUM/pull/158)).

## [0.12.4] - 2026-09-15

### Added in 0.12.4

- Automated catch-up for completed monthly analytics reports and added longer-lived interaction and traffic summaries ([#152](https://github.com/Bladeswillfall/VISCERIUM/pull/152), [#153](https://github.com/Bladeswillfall/VISCERIUM/pull/153)).

### Fixed in 0.12.4

- Repaired GitHub issue links on Support and Contact and fixed the Support heading at desktop widths ([#155](https://github.com/Bladeswillfall/VISCERIUM/pull/155), [#156](https://github.com/Bladeswillfall/VISCERIUM/pull/156)).

## [0.12.3] - 2026-09-14

### Added in 0.12.3

- Added an Obsidian StoryLine workflow for recording scene changes and reviewing story state ([#115](https://github.com/Bladeswillfall/VISCERIUM/pull/115)).
- Added a long-term aggregate analytics archive for page visits and community activity ([#150](https://github.com/Bladeswillfall/VISCERIUM/pull/150)).
- Prepared French and German translation placeholders without publishing new languages ([#141](https://github.com/Bladeswillfall/VISCERIUM/pull/141)).

### Fixed in 0.12.3

- Restored production contact-form configuration and clarified README privacy wording and related checks ([#145](https://github.com/Bladeswillfall/VISCERIUM/pull/145), [#148](https://github.com/Bladeswillfall/VISCERIUM/pull/148), [#151](https://github.com/Bladeswillfall/VISCERIUM/pull/151)).

## [0.12.2] - 2026-09-12

### Changed in 0.12.2

- Standardised site icons using locally stored solid Material Symbols ([#144](https://github.com/Bladeswillfall/VISCERIUM/pull/144)).
- Updated the Astro, Starlight, graph, timeline, image-processing, linting and gateway runtime dependencies ([#32](https://github.com/Bladeswillfall/VISCERIUM/pull/32), [#58](https://github.com/Bladeswillfall/VISCERIUM/pull/58), [#121](https://github.com/Bladeswillfall/VISCERIUM/pull/121), [#133](https://github.com/Bladeswillfall/VISCERIUM/pull/133), [#134](https://github.com/Bladeswillfall/VISCERIUM/pull/134), [#136](https://github.com/Bladeswillfall/VISCERIUM/pull/136), [#137](https://github.com/Bladeswillfall/VISCERIUM/pull/137), [#138](https://github.com/Bladeswillfall/VISCERIUM/pull/138), [#139](https://github.com/Bladeswillfall/VISCERIUM/pull/139), [#143](https://github.com/Bladeswillfall/VISCERIUM/pull/143)).

## [0.12.1] - 2026-09-11

### Fixed in 0.12.1

- Addressed accessibility issues found in the WCAG 2.2 AA audit, including skip links, headings, control contrast and missing artwork ([#142](https://github.com/Bladeswillfall/VISCERIUM/pull/142)).
- Added automated Axe accessibility checks to the existing browser test workflow ([#140](https://github.com/Bladeswillfall/VISCERIUM/pull/140)).

## [0.12.0] - 2026-09-10

### Added in 0.12.0

- Made the calendar year interactive, with year navigation, correct weekday alignment and timeline-aware dates ([#130](https://github.com/Bladeswillfall/VISCERIUM/pull/130)).

## [0.11.1] - 2026-09-09

### Added in 0.11.1

- Added contributor role rings and generated Solacon avatars for contributors without an available profile picture ([#131](https://github.com/Bladeswillfall/VISCERIUM/pull/131)).

## [0.11.0] - 2026-09-08

### Added in 0.11.0

- Published the human-authorship policy and creator commentary, with a corrected canonical statement route ([#127](https://github.com/Bladeswillfall/VISCERIUM/pull/127), [#128](https://github.com/Bladeswillfall/VISCERIUM/pull/128)).
- Separated private Workshop material from the public vault and tightened the publication boundary ([#125](https://github.com/Bladeswillfall/VISCERIUM/pull/125)).

### Changed in 0.11.0

- Removed article pagination from standalone policy pages ([#129](https://github.com/Bladeswillfall/VISCERIUM/pull/129)).

## [0.10.3] - 2026-09-07

### Changed in 0.10.3

- Redesigned Support with a full-width layout and a live Bluesky link ([#117](https://github.com/Bladeswillfall/VISCERIUM/pull/117)).

## [0.10.2] - 2026-09-04

### Fixed in 0.10.2

- Expanded the World Graph's readable fallback, improved node spacing and enlarged interactive targets ([#123](https://github.com/Bladeswillfall/VISCERIUM/pull/123), [#124](https://github.com/Bladeswillfall/VISCERIUM/pull/124)).
- Refined the Appreciate button's spacing and era-aware styling ([#119](https://github.com/Bladeswillfall/VISCERIUM/pull/119)).

## [0.10.1] - 2026-09-03

### Added in 0.10.1

- Tracked successful Kudos additions and removals as Rybbit events ([#122](https://github.com/Bladeswillfall/VISCERIUM/pull/122)).

## [0.10.0] - 2026-09-02

### Added in 0.10.0

- Introduced reversible Community Kudos with stable page IDs and Webmention appreciation counts ([#118](https://github.com/Bladeswillfall/VISCERIUM/pull/118)).

## [0.9.2] - 2026-08-30

### Added in 0.9.2

- Added a custom 404 page with links back to the Codex and improved the Support page's reading layout ([#114](https://github.com/Bladeswillfall/VISCERIUM/pull/114)).
- Added a browser test for delivery of Rybbit's homepage interaction events ([#113](https://github.com/Bladeswillfall/VISCERIUM/pull/113)).

## [0.9.1] - 2026-08-27

### Added in 0.9.1

- Added IndieWeb microformats to published articles and the site's identity markup ([#109](https://github.com/Bladeswillfall/VISCERIUM/pull/109)).
- Published missing CITADEL nation pages and repaired nation power-card links and artwork ([#112](https://github.com/Bladeswillfall/VISCERIUM/pull/112)).

### Changed in 0.9.1

- Moved reading navigation before article references and discussions, and standardised reading-event analytics on Rybbit ([#111](https://github.com/Bladeswillfall/VISCERIUM/pull/111)).
- Added a repository complexity limit for maintainable code ([#104](https://github.com/Bladeswillfall/VISCERIUM/pull/104)).

## [0.9.0] - 2026-08-26

### Added in 0.9.0

- Generated responsive public images and tiled Atlas maps so large artwork loads according to screen size and zoom ([#81](https://github.com/Bladeswillfall/VISCERIUM/pull/81), [#82](https://github.com/Bladeswillfall/VISCERIUM/pull/82)).
- Integrated self-hosted Rybbit analytics and redesigned the Contact page ([#97](https://github.com/Bladeswillfall/VISCERIUM/pull/97), [#95](https://github.com/Bladeswillfall/VISCERIUM/pull/95)).
- Explained Webmentions directly on article pages and repaired Webmention.io login metadata ([#85](https://github.com/Bladeswillfall/VISCERIUM/pull/85), [#83](https://github.com/Bladeswillfall/VISCERIUM/pull/83)).

### Changed in 0.9.0

- Improved first-load, homepage and mobile rendering, including deferred search and fewer render-blocking styles ([#96](https://github.com/Bladeswillfall/VISCERIUM/pull/96), [#98](https://github.com/Bladeswillfall/VISCERIUM/pull/98), [#99](https://github.com/Bladeswillfall/VISCERIUM/pull/99), [#100](https://github.com/Bladeswillfall/VISCERIUM/pull/100)).
- Split CI into separate jobs, simplified content-build stages and tightened metadata validation and architecture checks ([#86](https://github.com/Bladeswillfall/VISCERIUM/pull/86), [#89](https://github.com/Bladeswillfall/VISCERIUM/pull/89), [#90](https://github.com/Bladeswillfall/VISCERIUM/pull/90), [#91](https://github.com/Bladeswillfall/VISCERIUM/pull/91), [#92](https://github.com/Bladeswillfall/VISCERIUM/pull/92)).
- Clarified the comment gateway's MIT licence, authenticated trusted proxy headers and removed redundant advanced CodeQL configuration ([#87](https://github.com/Bladeswillfall/VISCERIUM/pull/87), [#88](https://github.com/Bladeswillfall/VISCERIUM/pull/88), [#93](https://github.com/Bladeswillfall/VISCERIUM/pull/93)).

### Fixed in 0.9.0

- Prevented an initial desktop sidebar shift, removed an ineffective report-only CSP directive and stabilised Firefox World Graph tests ([#101](https://github.com/Bladeswillfall/VISCERIUM/pull/101), [#102](https://github.com/Bladeswillfall/VISCERIUM/pull/102), [#84](https://github.com/Bladeswillfall/VISCERIUM/pull/84)).

## [0.8.0] - 2026-08-25

### Added in 0.8.0

- Enabled Webmentions and placed external responses below the article alongside separate discussions ([#80](https://github.com/Bladeswillfall/VISCERIUM/pull/80)).

## [0.7.0] - 2026-08-24

### Added in 0.7.0

- Replaced article Giscus comments with self-hosted Remark42 ([#66](https://github.com/Bladeswillfall/VISCERIUM/pull/66)).
- Added a protected comment-writing gateway and public-site security checks ([#70](https://github.com/Bladeswillfall/VISCERIUM/pull/70), [#69](https://github.com/Bladeswillfall/VISCERIUM/pull/69)).

### Changed in 0.7.0

- Simplified local build tooling, deferred below-the-fold comments and removed unused components ([#76](https://github.com/Bladeswillfall/VISCERIUM/pull/76)).
- Updated CodeQL Actions and the Starlight Changelogs dependency ([#73](https://github.com/Bladeswillfall/VISCERIUM/pull/73), [#74](https://github.com/Bladeswillfall/VISCERIUM/pull/74), [#71](https://github.com/Bladeswillfall/VISCERIUM/pull/71)).

### Fixed in 0.7.0

- Corrected the comment gateway's Docker base image so VPS builds work ([#75](https://github.com/Bladeswillfall/VISCERIUM/pull/75)).

## [0.6.2] - 2026-08-23

### Added in 0.6.2

- Added Reader settings with appearance controls and optional sensitive-media concealment ([#68](https://github.com/Bladeswillfall/VISCERIUM/pull/68)).

### Fixed in 0.6.2

- Repaired Giscus repository and locale settings and resolved Valenheim deployment regressions ([#62](https://github.com/Bladeswillfall/VISCERIUM/pull/62), [#64](https://github.com/Bladeswillfall/VISCERIUM/pull/64), [#67](https://github.com/Bladeswillfall/VISCERIUM/pull/67)).

## [0.6.1] - 2026-08-22

### Changed in 0.6.1

- Redesigned Lore templates for long-form writing and kept creator guidance out of published Codex pages ([#63](https://github.com/Bladeswillfall/VISCERIUM/pull/63)).

## [0.6.0] - 2026-08-21

### Added in 0.6.0

- Established WCAG 2.2 AA accessibility requirements and a progressive-enhancement contract for interactive content ([#51](https://github.com/Bladeswillfall/VISCERIUM/pull/51), [#56](https://github.com/Bladeswillfall/VISCERIUM/pull/56)).
- Prepared the Codex for future localisation while keeping English as the sole published language ([#52](https://github.com/Bladeswillfall/VISCERIUM/pull/52)).

### Changed in 0.6.0

- Documented the design system and formalised security headers and report-only CSP checks ([#57](https://github.com/Bladeswillfall/VISCERIUM/pull/57), [#55](https://github.com/Bladeswillfall/VISCERIUM/pull/55)).

## [0.5.4] - 2026-08-20

### Changed in 0.5.4

- Restyled Obsidian Bases controls to match the creator Home dashboard, then aligned the styling with current Bases markup ([#60](https://github.com/Bladeswillfall/VISCERIUM/pull/60), [#61](https://github.com/Bladeswillfall/VISCERIUM/pull/61)).

## [0.5.3] - 2026-08-18

### Fixed in 0.5.3

- Corrected CSS URL encoding in the creator Home hero image ([#50](https://github.com/Bladeswillfall/VISCERIUM/pull/50)).

## [0.5.2] - 2026-08-17

### Added in 0.5.2

- Added offline reading typography for the Obsidian vault ([#48](https://github.com/Bladeswillfall/VISCERIUM/pull/48)).

### Changed in 0.5.2

- Made first-party code comments easier to read and repaired tests after the Home dashboard refactor ([#47](https://github.com/Bladeswillfall/VISCERIUM/pull/47), [#49](https://github.com/Bladeswillfall/VISCERIUM/pull/49)).

## [0.5.1] - 2026-08-16

### Changed in 0.5.1

- Added Chronicle controls to the creator Home dashboard ([#43](https://github.com/Bladeswillfall/VISCERIUM/pull/43)).
- Added configurable Obsidian tag styling and corrected its support for Properties and Bases ([#44](https://github.com/Bladeswillfall/VISCERIUM/pull/44), [#45](https://github.com/Bladeswillfall/VISCERIUM/pull/45)).
- Clarified stylesheet ownership and shared validation and parsing logic across site features ([#46](https://github.com/Bladeswillfall/VISCERIUM/pull/46)).

## [0.5.0] - 2026-08-15

### Added in 0.5.0

- Added the Chronicle periodic-review workflow and article reading-time indicators ([#42](https://github.com/Bladeswillfall/VISCERIUM/pull/42)).
- Updated the local lore vault's organisation and source files ([#35](https://github.com/Bladeswillfall/VISCERIUM/pull/35)).

## [0.4.1] - 2026-08-10

### Added in 0.4.1

- Added a private daily-journal workflow for creator activity ([#36](https://github.com/Bladeswillfall/VISCERIUM/pull/36)).
- Published the Content & Production policy and redesigned the public footer ([#33](https://github.com/Bladeswillfall/VISCERIUM/pull/33)).

### Changed in 0.4.1

- Reorganised CITADEL lore around nations and organisations and made authored publication dates authoritative for SEO ([#34](https://github.com/Bladeswillfall/VISCERIUM/pull/34), [#37](https://github.com/Bladeswillfall/VISCERIUM/pull/37)).
- Restricted npm install scripts and resolved dependency and code-scanning security alerts ([#38](https://github.com/Bladeswillfall/VISCERIUM/pull/38), [#39](https://github.com/Bladeswillfall/VISCERIUM/pull/39)).

## [0.4.0] - 2026-08-06

### Changed in 0.4.0

- Introduced the canonical Codex sidebar hierarchy and consistent era and category navigation ([#29](https://github.com/Bladeswillfall/VISCERIUM/pull/29)).

## [0.3.3] - 2026-08-05

### Fixed in 0.3.3

- Updated the StoryLine privacy test to match local-only settings ([#28](https://github.com/Bladeswillfall/VISCERIUM/pull/28)).

## [0.3.2] - 2026-08-04

### Added in 0.3.2

- Added creator SOP checklists, worksheets and research provenance guidance ([#23](https://github.com/Bladeswillfall/VISCERIUM/pull/23)).

### Changed in 0.3.2

- Reworked the README, including a linked VISCERIUM banner and clearer licensing rules ([#22](https://github.com/Bladeswillfall/VISCERIUM/pull/22), [#24](https://github.com/Bladeswillfall/VISCERIUM/pull/24)).
- Made RSS and Atom publication dates author-controlled, and moved article sidebar references to Obsidian wikilinks ([#25](https://github.com/Bladeswillfall/VISCERIUM/pull/25), [#27](https://github.com/Bladeswillfall/VISCERIUM/pull/27)).

### Fixed in 0.3.2

- Restored licence and attribution files lost during a vault backup ([#26](https://github.com/Bladeswillfall/VISCERIUM/pull/26)).

## [0.3.1] - 2026-08-03

### Added in 0.3.1

- Added folder-aware Obsidian templates and normalised migrated World Anvil filenames ([#16](https://github.com/Bladeswillfall/VISCERIUM/pull/16), [#17](https://github.com/Bladeswillfall/VISCERIUM/pull/17)).
- Added marked Storyteller sections and header-image rendering inside Obsidian ([#18](https://github.com/Bladeswillfall/VISCERIUM/pull/18), [#19](https://github.com/Bladeswillfall/VISCERIUM/pull/19)).
- Updated source article content ([#15](https://github.com/Bladeswillfall/VISCERIUM/pull/15)).

### Fixed in 0.3.1

- Refined header-image behaviour, restored responsive Obsidian article widths and updated browser-test dependencies ([#20](https://github.com/Bladeswillfall/VISCERIUM/pull/20), [#21](https://github.com/Bladeswillfall/VISCERIUM/pull/21), [#7](https://github.com/Bladeswillfall/VISCERIUM/pull/7)).

## [0.3.0] - 2026-08-02

### Added in 0.3.0

- Added a Bases-first creator Home dashboard, metadata tools and article-image layouts ([#12](https://github.com/Bladeswillfall/VISCERIUM/pull/12)).
- Added an audit-first preparation tool for safely migrating World Anvil content ([#14](https://github.com/Bladeswillfall/VISCERIUM/pull/14)).

### Changed in 0.3.0

- Refined the Home heading and issue-severity indicators ([#13](https://github.com/Bladeswillfall/VISCERIUM/pull/13)).

## [0.2.1] - 2026-07-31

### Added in 0.2.1

- Enabled Giscus comments for standard lore pages while keeping structural pages excluded ([#9](https://github.com/Bladeswillfall/VISCERIUM/pull/9), [#10](https://github.com/Bladeswillfall/VISCERIUM/pull/10), [#11](https://github.com/Bladeswillfall/VISCERIUM/pull/11)).

### Changed in 0.2.1

- Made browser checks reproducible and removed duplicate private-authoring ignore rules ([#6](https://github.com/Bladeswillfall/VISCERIUM/pull/6), [#8](https://github.com/Bladeswillfall/VISCERIUM/pull/8)).

## [0.2.0] - 2026-07-10

### Added in 0.2.0

- Added automatically generated public index pages for every category folder containing published canon notes.
- Added subcategory and descendant-page listings to generated category routes.
- Added an automated What's New page driven by public note dates and Git history.

### Changed in 0.2.0

- Updated graph, backlinks, feeds, and sidebar navigation to use canonical public slugs.
- Excluded generated category indexes from RSS and Atom update feeds.

## [0.1.0] - 2026-07-08

### Added in 0.1.0

- Added the first VISCERIUM Codex changelog source file.
- Added the Starlight Changelogs integration and generated changelog pages.
- Added a distinct Changelogs section at the bottom of the left site-navigation sidebar.

### Notes

- Future codex feature updates should add a new version section above this entry.
- The `Unreleased` section can be used while drafting, but Starlight Changelogs ignores it until it becomes a dated version entry.

[Unreleased]: https://github.com/Bladeswillfall/VISCERIUM/blob/main/Site/CHANGELOG.md
