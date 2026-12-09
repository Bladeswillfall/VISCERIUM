# Public Codex UI smells audit

Date: 2026-12-07. Baseline: `main`, tree `da20cb53f803cb76c7877bfbb66bf42d5db01e3b`.

## Scope and method

This is a source-level design review, not a redesign or a browser acceptance test. The supplied LLM_UI_SMELLS.md defines eight smells. The governing repository slop.md and Site/DESIGN_SYSTEM.md also inform the recommendations. The source inventory contains 12 Astro page templates and 157 checked-in Markdown/MDX documents. The build generates more content, continuity pages, tag pages, category pages, feeds and plugin routes. The inventory below covers checked-in document paths individually, with shared-template findings distinguished from individually inspected copy. The 39 event article bodies were individually checked for implementation leakage. Other Markdown documents and generated route instances were not all individually read or rendered. The public web lookup returned a stale WorldAnvil version, not a reliable rendering of this Astro revision. No screenshot, live interaction, build, or accessibility test is claimed. Obtain the built sitemap before calling this a complete rendered-page audit.

Priority: P1 = clear reader-facing problem or functional distraction. P2 = hierarchy or copy improvement. P3 = optional change after visual confirmation. Findings describe source evidence, not proof of appearance or AI authorship.

## Summary

The largest confirmed issue is not the palette. It is developer context in public lore. All 39 checked-in event articles contain a "Timeline role" demonstration section. Calendar pages describe the route, data representation and anchor mechanics. The support and contact pages devote more space than necessary to channels, labels and unavailable options. The home page and primers repeat a kicker-plus-heading pattern. Preserve the distinct four-era setting, artwork, in-world documents, meaningful dates, reading accessibility, and interactive exploration. Do not turn the Codex into a generic minimalist SaaS site.

## Findings and proposed changes

Paths are relative to Site/ unless otherwise stated. IDs are stable review references.

| ID | Priority | Surface and evidence | Proposed change |
| --- | --- | --- | --- |
| F01 | P1 | 39 event articles: all inspected bodies contain a "Timeline role" heading and text beginning "This entry demonstrates". Same-day events expose editorial order and deterministic sorting. See inventory. Smell 2. | Remove developer demonstration prose from canonical Vault source notes, then regenerate. Preserve dates, uncertainty, event type, importance, order and all lore. Keep showcase fixtures and authoring examples outside reader-facing narrative. Review whether the public showcase tag is useful to readers before changing it. |
| F02 | P1 | /calendar/: calendar.mdx introduces the "first implemented" system, structured data and editor guide. /calendar/okse/: explains route, anchors and literal URL code examples. Both hard-code explanatory copy about displayed year 4. Smell 2. | Lead with the Okse calendar, months and intercalary days. Explain date selection and year navigation. Move implementation and anchor examples to CALENDAR_AUTHORING.md. Show the selected year and leap state from actual calendar state, rather than static explanatory prose. Preserve both URLs, deep links and date semantics. |
| F03 | P1 | /support/: SupportHub.astro:28–74 adds numbered "01 / issue" labels, repeated GitHub issue metadata and two non-actionable monetary cards. Lines 76–113 reserve social account slots. supportLinks.mjs:36–60 has Ko-fi and Patreon without URLs, plus four unlinked social accounts. Smells 1, 2, 3, 5, 6. | Put available issue actions in a compact list with one title and purpose per action. Remove decorative numbers and duplicate issue labels. Present the active Bluesky link. Hide unlaunched channels or use one quiet availability sentence if the owner wants the roadmap public. Do not invent accounts or payment links. |
| F04 | P1 | /contact/: contact.astro:26–83 repeats public/private explanations three times. Lines 88–92 show "VISCERIUM / contact" and always-normal "Channel available". contact.css:242,324 uses monospace identity and shell labels. Smells 1, 2, 3, 7. | Use "Contact" and two clear paths: report a public issue or send a private message. Keep one public issue action. Show status only when unavailable or when a submission needs feedback. Retain required field labels, limits, privacy warning, honeypot and server-side form behaviour. |
| F05 | P2 | /: HomeGateway.astro:8–22 stacks an eyebrow, brand, tagline and two buttons. Lines 110–112 and 155–157 repeat a kicker plus a rhetorical heading. homepage.css:158 makes eyebrows uppercase. RecentArticles.astro:74 exposes "Era treatments in the compact article list". Smells 1, 2, 7. | Keep the wordmark and four distinct era gateways as the signature. Use one clear introduction and one primary Start here action. Make the era gateway immediately discoverable. Remove redundant kickers and the styling-oriented recent articles hint. Retain the existing era choice and links, chronological intent and Rybbit events. |
| F06 | P2 | /start-here/: StartHerePrimer.astro:26–42,126–127,154–155,179–180,221–222,244–245,270–272 repeats eyebrow plus aphorism. Lines 106–116,163–172,254–274 offer three breadcrumb questions and a suggested route. Smells 1, 5, 7. | Keep the guided path, era bands, illustrations and lore tone. Use meaningful section headings ("The four eras", "Errack", "Myrkild", "Resonance") rather than duplicate heading pairs. Retain the questions only if they visibly help readers choose their next article. Use "Your suggested reading" and direct empty-state copy. Verify selection, undo, keyboard and no-JS links. Do not rewrite authored lore into corporate utility copy. |
| F07 | P2 | /eras/citadel/, /eras/smog/, /eras/nearsight/, /eras/entropy/: EraPrimer.astro:81–84,118–128,156–168,179–185,211–215,228–232 repeats era, map and section eyebrows. Line 160 says "without front-loading the encyclopaedia". era-primer-pages.css:305–312 overlays a pill with blur. Smells 1, 2, 5, 7. | One shared primer change. Retain era number only when it clarifies chronology. Use one heading per section, concise factual intros, and a single clear map action. Keep banners, era-specific accents, historical knowledge boundaries and links to events. Verify all four editions independently. |
| F08 | P2 | /maps/: maps/index.astro:24–26 adds "Explore VISCERIUM" before Atlas and describes the tool's mechanics. map card count at line 40 is real. maps.json has one checked-in map with zero markers. /eras/citadel/errack-citadel-map/ description calls out non-canon exploration demo. Smells 1, 2, 5. | Remove the generic eyebrow. Say "Explore maps of VISCERIUM." Keep meaningful marker count if it helps selection, and set accurate expectations for unmarked maps. Remove internal demo wording from the public description at its canonical source. Preserve map art and attribution. |
| F09 | P2 | /maps/[id]/: WorldMap.astro:81–88 adds Atlas above a specific map title. Lines 168–169 add a Location inspector label. maps.css:548 animates inspector children for 150ms and line 562 respects reduced motion. Smells 1, 5 and motivation check. | Keep map canvas dominant, label actual controls and avoid duplicate headings when context is already clear. Keep inspector animation only if it helps communicate a selection change and remains visible without animation. Retain search, reset, layers, details, accessible marker list, attribution and true empty states. Test map with zero markers, mobile and keyboard. |
| F10 | P2 | /relationships/ and era-scoped variants: relationships/index.astro:9–11 says "explicit structured relationships rather than every wikilink"; eras/[era]/relationships/index.astro:35–37 explains participating entities and Universal data. RelationshipGraph.astro:96–97 and 179 use extra eyebrow labels. en-GB.json:302 says "explicit relationship data" and "graph canvas". Smells 1, 2, 5. | Use "Explore relationships between people, nations and organisations." For era scope explain "Showing [era] and all-era relationships." Keep relationship types, filters, scope and list/graph equivalence. Rename Inspector to Details where appropriate. Keep real graph empty/loading states. |
| F11 | P2 | /timelines/: timelines/index.astro:16–30 adds "Absolute world-time archive", compilation explanation, event-count kicker and duplicate title/Open timeline links. /timelines/[id]/: line 32 says "Generated chronology". Smells 1, 2, 5. | Use one linked title with date range, optional event count and distinct era article link. Explain that calendar changes do not change event order only beside the relevant control. Remove "Generated chronology". Preserve full chronology and embedded timelines. |
| F12 | P2 | /degel-system/ explorer: DegelSystemExplorer.astro:59–61 and 101–102 stack headings. Lines 176–177 call the list a "lightweight semantic list". degel-system.css:237–268 uses gradient lighting/planet placeholders. Smells 1, 2, 4. | Name the views "Map" and "List". Remove accessibility implementation jargon from visible copy. Retain schematic orbital distances and planet illustrations that communicate real fictional geography. Verify which placeholder art is actually rendered before proposing replacement. |
| F13 | P2 | Shared article shell: CodexPageSidebar.astro:116–140 includes default "Status", "Type", "Era" and other fields. Lines 181–183 repeat type, title and description. article-pages.css:175,193,219 uses uppercase metadata treatments. ContinuitySwitcher.astro:40 renders a Universal badge. Smells 1, 3, 5. | Suppress default published status on public entries when it adds no information. Keep stub warnings, content notes, relevant era/type, authorship, licenses and dates. Avoid repeating the exact main title/description in the infobox where orientation is already clear. Keep Universal if it conveys continuity scope, not as fake telemetry. Retain field labels and actual facts, use normal text and spacing where practical. |
| F14 | P2 | Shared reader controls: ReaderSettings.astro:49–50 repeats "Reader controls" above the settings title. en-GB.json:100 supplies the string. Smell 1. | Remove duplicate kicker. Keep font, theme, accessibility and mature-image settings, explanatory text that affects reader decisions, keyboard shortcuts, live state and focus management. Do not change reader preferences. |
| F15 | P2 | 404: 404.astro:20–25 combines 404 watermark, "Error 404 / record unavailable", title and lead. Lines 31–53 provide five recovery routes. Smells 1, 5, 7. | One heading "Page not found", one short explanation, prominent search and Start here / home links. Keep intentional 404 artwork or watermark only if it does not compete with recovery. Confirm search opens and links work. |
| F16 | P2 | /index/: WorldGraph.astro:47–91 includes actual count, mode selector, graph loading status, alphabetical fallback and a redundant "Browse every published entry in the Index." Smells 5, 7. | Keep graph/tree/A–Z views, actual counts, search and loading or unavailable status. Remove the redundant intro below the alphabetical heading. Verify mobile switcher and fallback. |
| F17 | P3 | Generated category/tag listings: generate-category-pages.mjs and generate-era-tag-pages.mjs produce repeated introductions and type metadata. Example: eras/citadel/tags/atlas/index.md explains Universal inclusion. Category entries often repeat type names. Smells 1, 2, 5. | Use concise heading and list. Explain all-era inclusion when it changes the results. Keep meaningful counts and labels when they distinguish entries. Avoid one bordered card per item. Apply at generator source, not generated output. |
| F18 | P3 | Brand/motion: homepage.css:72 and 292–342 uses era-specific radial gradients, start-here-pages.css:133,432 uses atmospheric glows; era-primer-pages.css:312 and timeline-canvas.css:1237 use blur. Smell 4 and motivation check. | Treat as visual review candidates, not confirmed defects. Compare with the authored art and remove only washes, halo and blur that obscure content or compete with hierarchy. Keep real map/planet lighting, readable image scrims and functional canvas overlays. No global gradient ban. |
| F19 | P3 | Article artifacts: artifact-documents.css:104–123 and 194–199 uses paper texture, clipped edges and distinct historical typography. Smell 8 check. | Preserve in-world artifacts and era design. Verify clipped edges do not crop text, and normal reading mode is legible. A fictional document has a reason to look like a document. Do not apply paper styling to ordinary utility controls. |
| F20 | P3 | Shared comments, kudos and webmentions: Kudos.astro:181,209–222 and Webmentions.astro:69 represent real request/error states. CodexFooterRail.astro:11–30 has actual rights and navigation links. | Keep real state and rights, functional icons, author credits and external links. Check whether social/response headings duplicate each other in the rendered page. No blanket removal of IndieWeb or community features. |

## Eight-smell disposition

1. Eyebrows: confirmed repeated headings and tactical labels in F03–F15. The issue is redundant context, not uppercase alone.
2. Context leakage: confirmed across events, calendars, support, atlas, timelines and relationship copy. Fix public narrative at its authoring source.
3. Fake telemetry: normal contact availability is redundant. Unavailable, loading, error, stub, content warnings and real chronology metadata remain useful. No verified perpetual pulse from inspected excerpts.
4. Generic purple/aurora: no confirmed generic purple palette from the inspected colour-token matches. Atmospheric gradients exist. Review their rendered contribution before removal.
5. Container overuse: support cards and repeated card metadata are the strongest candidates. Visual density, nesting, fingernails, clipping and alignment need screenshots.
6. Emoji/icon decoration: no systematic emoji-prefixed UI heading found in inspected excerpts. Preserve functional icons and brand marks. Remove duplicated support watermark icons if they add no information.
7. Performative copy: repeated prompts, explanatory filler and technical reassurance are candidates. Literary worldbuilding voice is not itself a defect.
8. Second-order taste: do not replace era identity with a generic editorial theme. Existing reading fonts and artifact-specific treatments serve a distinct medium. Verify the ordinary shell separately from fictional artifacts.

## Route inventory and coverage

The following custom page templates were inspected for UI markup. Dynamic routes list known families, not an assertion of deployment.

| Route | Finding / disposition |
| --- | --- |
| / | F05, F18 |
| /404/ (404 response template) | F15 |
| /contact/ | F04 |
| /support/ | F03 |
| /index/ | F16 |
| /maps/ | F08 |
| /maps/errack-citadel/ and any generated map ID | F09 |
| /relationships/ | F10 |
| /eras/citadel/relationships/, /eras/smog/relationships/, /eras/nearsight/relationships/, /eras/entropy/relationships/ | F10; confirm generated paths and scope in build |
| /timelines/ | F11 |
| /timelines/super/, /timelines/citadel/, /timelines/smog/, /timelines/nearsight/, /timelines/entropy/ | F11; shared template inspected, each dataset requires visual verification |
| /community/[id]/ | Redirect/compatibility fallback at community/[id].astro:45–46 is direct; no cosmetic redesign proposed. Verify generated redirects, not individual IDs. |

Starlight plugin tag/changelog routes, generated continuity/category pages, attribution routes and content regenerated from Vault need a built sitemap pass. The RSS/Atom, JSON and robots endpoints are machine interfaces, not UI pages. Do not change them for this visual audit.

### Checked-in content inventory

Each entry is a file-derived route candidate, not proof it is deployed. "Checked" means the relevant copy was individually inspected. "Inherited" means the finding applies through a shared template or generator; it does not claim a full article-body review.

| Route | Coverage and recommendation |
| --- | --- |
| /calendar/ | Checked: F02; replace technical route/data copy. |
| /calendar/okse/ | Checked: F02; replace technical route/data copy. |
| /degel-system/crucibus/ | Inherited: F13; individual content and layout review pending. |
| /degel-system/degel/ | Inherited: F13; individual content and layout review pending. |
| /degel-system/errack/ | Frontmatter sampled: F13/F19; preserve domain metadata; body visual review pending. |
| /degel-system/eye-of-visi/ | Inherited: F13; individual content and layout review pending. |
| /degel-system/eye-of-vordr/ | Inherited: F13; individual content and layout review pending. |
| /degel-system/ | Checked example: F12/F17; explorer wiring requires build confirmation. |
| /degel-system/the-shards/ | Inherited: F13; individual content and layout review pending. |
| /eras/citadel/ | Shared primer inspected: F07; check edition content and appearance. |
| /eras/citadel/errack-citadel-map/ | F08; description verified in map data; article body review pending. |
| /eras/citadel/events/ | Checked example: F17; keep alphabetical structure. |
| /eras/citadel/events/the-ash-winter-pilgrimage/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-breaking-of-lorndale/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-first-crowning-at-skallfast/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-galdyr-compact/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-hollow-feast-of-veyr/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-night-of-seven-bells/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-opening-of-the-bone-road/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-silence-after-seven-bells/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/events/the-verigoth-chain-census/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/citadel/nations/ | Inherited: F17; keep alphabetical structure. |
| /eras/citadel/nations/okse-dominion/ | Frontmatter sampled: F13/F19; preserve domain metadata; body visual review pending. |
| /eras/citadel/tags/atlas/ | Checked example: F08/F17; remove demo wording at source. |
| /eras/citadel/tags/cells/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/citadel/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/dominion/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/era/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/eras/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/errack/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/events/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/faction/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/factions/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/galdyr/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/legend/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/locations/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/lorndale/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/maps/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/myrkild/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/nadirs/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/nation/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/nations/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/okse/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/planet/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/resonance/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/same-day/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/species/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/timeline-showcase/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/trade/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/underlings/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/citadel/tags/verigoth/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/ | Shared primer inspected: F07; check edition content and appearance. |
| /eras/entropy/events/garmir-gate-ignition/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/ | Inherited: F17; keep alphabetical structure. |
| /eras/entropy/events/the-abberath-disclosure/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-first-confirmed-naranor-relay/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-gate-ignition-echo/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-juggernaut-compact/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-last-calendar-correction/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-myrkild-amnesty-schism/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-pathfinder-exodus/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-vacuum-siege-of-satol-reach/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/events/the-vodr-signal-bloom/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/entropy/tags/abberath/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/cells/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/entropy/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/era/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/eras/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/errack/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/events/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/garmir/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/intercalary/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/juggernauts/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/locations/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/myrkild/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/nadirs/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/naranor/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/pathfinder/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/planet/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/same-day/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/satol/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/species/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/timeline-showcase/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/underlings/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/entropy/tags/vodr/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/ | Checked example: F17; keep alphabetical structure. |
| /eras/nearsight/ | Shared primer inspected: F07; check edition content and appearance. |
| /eras/nearsight/events/first-aesir-mk-2-fielding/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/first-jade-current-compact-deployment/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/formation-of-astu/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/ | Inherited: F17; keep alphabetical structure. |
| /eras/nearsight/events/krg-recovery-at-kraal-nine/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/tcsc-bastion-doctrine-adopted/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/the-corporate-genetic-bidding-programme/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/the-garmir-quarantine/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/the-kraal-nine-signal-return/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/the-nearsight-blackout/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/events/the-rd-76-dart-plunge-trial/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/nearsight/tags/aesir/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/astu/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/blackout/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/cells/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/era/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/eras/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/errack/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/events/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/garmir/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/genetics/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/jade-current/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/krg/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/locations/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/myrkild/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/nadirs/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/nearsight/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/planet/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/rd-76/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/same-day/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/species/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/tcsc/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/timeline-showcase/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/nearsight/tags/underlings/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/ | Shared primer inspected: F07; check edition content and appearance. |
| /eras/smog/events/ | Inherited: F17; keep alphabetical structure. |
| /eras/smog/events/the-black-furnace-accord/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-brass-lung-winter/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-engimanutur-explosion/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-first-resonance-meter-standard/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-grey-armistice/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-hollowed-labour-panic/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-nine-stack-lockout/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-nine-stack-strike/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-skyhook-demonstration/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/events/the-trench-line-at-orra-vale/ | Checked: F01; remove Timeline role demonstration prose, retain historical facts. |
| /eras/smog/tags/armistice/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/aviation/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/cells/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/era/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/eras/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/errack/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/events/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/industry/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/intercalary/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/locations/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/myrkild/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/nadirs/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/planet/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/public-health/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/same-day/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/science/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/smog/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/species/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/timeline-showcase/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/trench-war/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /eras/smog/tags/underlings/ | Inherited: F17; inspect scoped results and redundant metadata. |
| /myrkildicary/ | Inherited: F17; keep alphabetical structure. |
| /myrkildicary/myrkild/ | Frontmatter sampled: F13/F19; preserve domain metadata; body visual review pending. |
| /start-here/ | Shared component inspected: F06, F18. |

## Implementation order

1. Correct the public copy: F01, F02, F08, F10, F11, F12. Edit canonical Vault notes or generators. Do not hand-edit generated docs.
2. Simplify Contact and Support: F03, F04. Preserve behaviour, privacy and all valid destinations.
3. Remove duplicated framing in home and primer components: F05–F07. Preserve story voice, artwork, navigation, and analytics.
4. Simplify shared article metadata, settings and list hierarchy: F13–F17. Use existing design-system tokens and CSS ownership.
5. Perform a rendered visual audit before making F18–F20 changes. Avoid speculative redesigns or new dependencies.

## Acceptance checks for implementation PRs

- Enumerate the built sitemap and compare it with the inventory. Visit each unique route and document newly generated routes.
- Capture the homepage, Start Here, all four era primers, article variants, contact, support, 404, calendar views, map, relationship views, timelines, graph modes, tag/category listings and attribution/statement/release pages in dark and light modes. Check mobile, tablet and desktop.
- Verify keyboard and touch, reduced motion, no-JS fallbacks, zoom, long headings, contrast, clipping, and loading/error/empty states. Check real links and controls, not just class names.
- Confirm the 39 reviewed event pages retain original historical content and date/order metadata. Confirm timeline ordering, calendar deep links, map attribution and era scopes still work.
- Reuse existing browser coverage, including Site/tests/browser/representative-visual-audit.spec.mjs. Add tests only for intended behaviour that existing tests do not protect. Do not add tests that enforce decorative class names or assert that deleted text stays deleted.
- Run the relevant sync/validation/build and tests before merging implementation. This review changes only documentation. No tests have been executed.

## Implementation status (PR #329)

The branch now implements the confirmed source-level findings across the event source notes, calendar, map description, homepage, Start Here, era primers, support, contact, exploration pages, timeline listings, 404, reader settings, sidebar and generated index copy. Support now prioritises working destinations and uses a compact issue list. All 39 reviewed event notes retain their frontmatter. The generated content tree is not edited by hand; the build must regenerate it from Vault.

Some changes are intentionally partial. The homepage retains the two useful navigation actions. The era map retains both working map links, and the sidebar retains its accessible title. The visual-only candidates F18–F20 remain open until rendered evidence is available. No global palette, typeface or artwork changes are proposed.

Validation: the source edits were checked against the branch and the known affected browser assertions were adjusted to reflect intended behaviour. Local clone failed because GitHub could not be resolved in the execution environment. No build, sync, browser interaction or screenshot check was run. Keep the PR in draft until the preview and CI checks are reviewed.

## Follow-up review (8 December 2026)

Cloudflare deployed preview `0efd98ea.viscerium-site.pages.dev` for commit `0f6f0d4`. The completed Checks run 47932287267 passed the production build, browser functional checks and enabled contact form check. The unit job failed on two assertions: duplicate changelog headings and a source-text assertion for the former 404 headline. Run 48098649631 reproduced both unit failures. The follow-up fixes the heading collision and removes the redundant literal-copy assertion while retaining the route configuration check and existing browser recovery test. It also corrects the unavailable contact introduction, avoids empty timeline action wrappers, removes build terminology from support copy and trims the Webmention introduction. No claim of visual verification: DNS resolution for the preview failed in the local execution environment. Review the new commit's checks and preview before merging. F18 and F19 remain open, and F20 is only partially reviewed at source level.
