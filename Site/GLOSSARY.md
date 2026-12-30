# Glossary variables

Edit [the public glossary](../Vault/Glossary.md) to add or update a term. For an article-backed entry, `source` is the Markdown path relative to the lore folder; the title, description, era, IPA pronunciation, phonetic pronunciation and route come from that article. Edit these fields only in the article. This file is public: never add draft lore or private notes.

In an Obsidian Markdown article, use `[](var:muld)` to insert the registry's canonical label and definition link. Use `[a different label](var:muld)` to keep custom wording while pointing at the same definition. The publishing pipeline resolves these explicit Markdown links. Obsidian itself does not render the Codex tooltip. Code examples and unrelated words are unaffected.

Each standalone entry has a unique lowercase hyphenated `id`, `term`, `type`, `category`, and `era` (Universal, CITADEL, SMOG, NEARSIGHT or ENTROPY). Definition, abbreviation, pronunciation and translation variables require a plain-text `definition`. A text variable inserts its canonical term as plain text, with no link; its definition is optional. An optional `href` links to a published Codex article. Use a separate ID for each historically distinct definition. Unknown variable IDs and invalid or duplicate registry entries fail the build.

Optional dictionary fields are `syllabification` (for example, `ex·am·ple`), `pronunciation` (IPA, including slash delimiters) and `partOfSpeech` (for example, `noun`). Each supplied field must be a non-empty plain-text string. Omit fields that lack an approved value. The tooltip and glossary page display these fields in that order, before the definition. An optional `phoneticPronunciation` field (for example, `seh-RAH-vash`) adds a separate line labelled `Pronounced:` in the same style as the IPA. Capitalise the stressed syllable; do not include the label in the stored value.

Definitions are visible at /glossary/ even without JavaScript. Inline references use the existing smart tooltip on hover/focus; following the link opens the definition on touch or without JavaScript. The registry is shared by the Markdown transform and glossary page.

## When to link or define a term

Use the ordinary Obsidian article link when a dedicated published article exists and the reader would benefit from visiting it. Use a glossary variable for a specialist term without its own article. Do not add both treatments to the same occurrence, or turn every repeated mention into a tooltip. Mark the first useful occurrence in a major section; repeat only when the new section warrants it. Leave headings, quotations and ordinary words alone. The prose must still make sense without following a link.

The `var:` syntax explicitly requests a dictionary definition, even when the registry has an article `href`. The linking convention above is an authoring rule, not automatic rewriting. See [Wikipedia's linking guidance](https://en.wikipedia.org/wiki/Wikipedia:Manual_of_Style/Linking#Duplicate_and_repeat_links) for the editorial principle.

The initial entries are based on the published Resonance and Muld articles, including the five variants. The Resonance and Muld articles demonstrate ordinary article links alongside dictionary-only terms. Add or revise further definitions through normal canon review.

## UNIT scales

Edit [Unit scales](../Vault/System/Unit%20Scales.md) for rating levels, labels, numerals, threat colours and definitions. The build imports these definitions into the same glossary registry. Keep existing value keys and glossary IDs stable; do not duplicate these entries in the main glossary.
