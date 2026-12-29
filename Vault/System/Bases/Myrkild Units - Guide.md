# Myrkild Unit Database

The Myrkild unit database uses **Obsidian Bases** as a browsing and editing layer over normal Markdown notes.

> [!important] Source of truth
> The `.base` file is only a view. Each unit profile is a Markdown note whose YAML properties hold stable structured data. Lore and Storyteller prose remain in the Markdown body.

## Open the database

Open [[Myrkild Units.base]] directly, or use the embedded VISCERIUM card browser below.

![[Myrkild Units.base#All Units]]

The Base currently provides:

- **All Units** — VISCERIUM profile cards grouped by Myrkild species.
- **CITADEL / SMOG / NEARSIGHT / ENTROPY** — era-specific VISCERIUM card browsers.
- **Mutated / Purespawn** — origin-specific VISCERIUM card browsers.
- **Irradiated** — irradiated variants only.
- **Database** — table view for bulk editing and comparison.

The card renderer is supplied by the first-party **VISCERIUM Unit Cards** plugin. It uses the same Markdown/YAML source as the Base; it is presentation only.

Older imported profiles may show `PROFILE` or `?` for fields introduced by the newer entity/unit framework. This is intentional. Do not invent values to make a card look complete.

## Seed data

The first pass seeds **20 real profiles** from `Myrkild units - populated.xlsx` so the workflow can be tested without treating the entire messy WIP sheet as settled canon.

The seed covers all seven Myrkild species in both Mutated and Purespawn CITADEL profiles, plus representative irradiated profiles in SMOG, NEARSIGHT, and ENTROPY.

They live under `Drafts/Databases/Myrkild Units/` and are deliberately marked `status: draft` and `review_status: imported`.

Repeated constructs across eras are treated as era-specific profiles. This preserves era-specific threat ratings, tactics, counterplay, and visual notes rather than flattening them into one record.

## Creature and encounter profiles

A Myrkild profile may represent a predator, parasite, scavenger, excavator, territorial construct, cult figure, or organised combat formation. Do not force a military role onto a creature whose normal behaviour is ecological.

- Use `profile_scope: entity` for one creature or named individual, and `unit` for a group acting together.
- Distinguish a recurring creature family from a named individual. Use the same species and origin vocabulary; a local legend is not a new species.
- Use `natural_host` for Mutated records. Purespawn does not require a host.
- Use the description for identity and a visible or behavioural distinction, not a placeholder imported-profile summary.
- Record habitat, feeding, and signs of presence where useful. Keep observed behaviour separate from beliefs, rumours, and unverified remedies.
- Threat is the response required by the represented entity or group in its era. Leave it unknown when not established. Do not use a creature level or external game statistic.
- Use the Storyteller footer for cultural consequences, encounter signs, and informed responses.

Draft profiles belong in the private Workshop. The shared Base and renderer remain in the public repository; the Workshop links to shared System and Templates and copies the plugin runtime through its sync script.

## Adding a new unit

1. Create the note inside the appropriate `Drafts/Databases/Myrkild Units/<Origin>/<ERA>/` folder.
2. Apply the [[Myrkild Unit Profile]] template.
3. Give it a unique `unit_id`.
4. Fill in the structured properties needed to place and use it.
5. Add artwork using an Obsidian attachment link in `image`, for example `"[[Assets/Images/Myrkild/example.webp]]"`.
6. Review the result in [[Myrkild Units.base]].

Because the Base filters on `type: myrkild-unit` rather than folder path, a reviewed unit can later move into `Lore/` without disappearing from the database.

## Storyteller section

The profile framework keeps canonical VISCERIUM data system-neutral. Ecological function or battlefield role, response-based Threat, behaviour, countermeasures and availability belong here; external game-system conversions do not.

When a specific story needs more, write normal Markdown inside the marked `## Storyteller View` footer. Useful material may include:

- signs of presence and encounter context;
- what informed people know or do in response;
- a consequence or complication beyond combat;
- tables, images or other material that would be clumsy or impossible in a property field.

For an older unit note without markers, place the cursor at its end, run **Templater: Insert template**, and choose [[Add Storyteller Fields]]. The retained template name inserts the marked Markdown section; it does not add Storyteller properties.

Do not add headings simply to make the profile look complete. Follow [[Entity Authoring SOP]] and [[Storyteller View SOP]].

## Availability model

The first-pass constraint fields are intentionally light:

- `era` — when this profile exists.
- `locations` — known places or territories where it can occur.
- `biomes` — environmental constraints.
- `rarity` — how exceptional the encounter is.
- `natural_host` — biological prerequisite for Mutated profiles.
- `myrkild_species`, `strain`, and `subtype` — Myrkild-specific constraints.

Do not turn this into a simulation for its own sake. Add a field when it answers a useful worldbuilding question.

The practical target is:

> **Can X plausibly exist in Y place during Z era?**

If the database can answer that consistently, it is doing its job.

## Promotion to public canon

Imported notes are WIP. When a unit is ready for the Codex:

1. Review and rewrite the imported profile.
2. Resolve any source-sheet discrepancy warning.
3. Move it into an appropriate folder under `Lore/`.
4. Set `status: published`.
5. Ensure `title` and `description` are suitable for publication.
6. Confirm that any public Storyteller material sits between one valid marker pair.
