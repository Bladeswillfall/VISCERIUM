# VISCERIUM Unit Cards

Edit `src/main.js`, `styles.css` and `manifest.json` here. The vault runtime is a generated copy. Do not edit it directly.

Run `node Tools/scripts/sync-obsidian-plugins.mjs --write` in the main repository. Use `--check` to check the generated runtime. In the Workshop checkout, run its existing `./Scripts/sync-obsidian-plugins.sh`. Commit the generated files in their respective repositories. The Workshop script preserves vault-specific plugin settings. Run `node Tools/obsidian-viscerium-unit-cards/roster-matrix.test.cjs` to test the core against the shared configuration.

The plugin reads `Vault/System/Unit Scales.md` and `Vault/System/Reference Profiles.md`. The Workshop uses its existing System link. The temporary Workshop reference note remains a fallback until the companion PR merges. Roster intentions remain private to the Workshop. Open `System/Bases/Unit Profiles.base` in either vault. The Workshop already links to the live `Lore` and `System` folders. The shared Base includes profiles under `Lore` and `Drafts`, but excludes archived copies and templates. The live vault has no access to private Workshop drafts. Verify that Obsidian indexes the linked Lore folder before relying on combined roster counts. No separate import or index is needed if the links are indexed correctly.

The assessor is advisory. No article metadata or threat rating is written. Desktop and mobile Obsidian runtime validation is required before release.
