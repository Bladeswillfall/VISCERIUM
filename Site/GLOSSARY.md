# Glossary variables

Edit [the public variable registry](src/data/glossary.json) to add or update a term. This file is public: never add draft lore or private notes.

In an Obsidian Markdown article, use `[](var:muld)` to insert the registry's canonical label and definition link. Use `[a different label](var:muld)` to keep custom wording while pointing at the same definition. The publishing pipeline resolves these explicit Markdown links. Obsidian itself does not render the Codex tooltip. Code examples and unrelated words are unaffected.

Each entry has a unique lowercase hyphenated `id`, `term`, `type`, `category`, and `era` (Universal, CITADEL, SMOG, NEARSIGHT or ENTROPY). Definition, abbreviation, pronunciation and translation variables require a plain-text `definition`. A text variable inserts its canonical term as plain text, with no link; its definition is optional. An optional `href` links to a published Codex article. Use a separate ID for each historically distinct definition. Unknown variable IDs and invalid or duplicate registry entries fail the build.

Optional dictionary fields are `syllabification` (for example, `ex·am·ple`), `pronunciation` (IPA, including slash delimiters) and `partOfSpeech` (for example, `noun`). Each supplied field must be a non-empty plain-text string. Omit fields that lack an approved value. The tooltip and glossary page display these fields in that order, before the definition.

Definitions are visible at /glossary/ even without JavaScript. Inline references use the existing smart tooltip on hover/focus; following the link opens the definition on touch or without JavaScript. The registry is shared by the Markdown transform and glossary page.

The first two entries are adapted from the published Muld and Resonance article descriptions. Add or revise further definitions through normal canon review.
