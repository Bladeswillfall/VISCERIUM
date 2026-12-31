# VISCERIUM Unit Cards

Edit `src/main.js`, `styles.css` and `manifest.json` here. The vault runtime is a generated copy. Do not edit it directly.

Run `node Tools/scripts/sync-obsidian-plugins.mjs --write` to update the main vault. Run `node Tools/scripts/sync-workshop-unit-cards.mjs --write ../VISCERIUM-workshop` to update the Workshop checkout. Use `--check` instead of `--write` to compare files without changing them. Commit each generated copy in its own repository. Run `node Tools/obsidian-viscerium-unit-cards/roster-matrix.test.cjs` to test the core against the shared configuration.

The plugin reads `Vault/System/Unit Scales.md` and `Vault/System/Reference Profiles.md`. The Workshop uses its existing System link. The temporary Workshop reference note remains a fallback until the companion PR merges. Roster intentions remain private to the Workshop. Both vaults query only their local Bases results. Cross-vault aggregation is not yet implemented.

The assessor is advisory. No article metadata or threat rating is written. Desktop and mobile Obsidian runtime validation is required before release.
