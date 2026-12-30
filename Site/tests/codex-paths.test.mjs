import test from 'node:test';
import assert from 'node:assert/strict';
import { vaultSourceSlug } from '../src/lib/codex-paths.mjs';

test('a nation article keeps its route when moved into a self-named nation folder', () => {
  assert.equal(
    vaultSourceSlug('Eras/CITADEL/Nations/Okse Dominion/Okse Dominion.md'),
    'eras/citadel/nations/okse-dominion',
  );
  assert.equal(
    vaultSourceSlug('Eras/CITADEL/Nations/Okse Dominion.md'),
    'eras/citadel/nations/okse-dominion',
  );
});

test('nested nation content keeps meaningful path segments', () => {
  assert.equal(
    vaultSourceSlug('Eras/CITADEL/Nations/Okse Dominion/Organisations/Iron Circle.md'),
    'eras/citadel/nations/okse-dominion/organisations/iron-circle',
  );
  assert.equal(
    vaultSourceSlug('Eras/CITADEL/Nations/Okse Dominion/Regions/Halvmaneheimr/Halvmaneheimr.md'),
    'eras/citadel/nations/okse-dominion/regions/halvmaneheimr/halvmaneheimr',
  );
  assert.equal(
    vaultSourceSlug('Eras/CITADEL/Organisations/House/House.md'),
    'eras/citadel/organisations/house/house',
  );
});

test('Myrkild unit routes retain the era-first Myrkildicary hierarchy', () => {
  assert.equal(vaultSourceSlug('Eras/CITADEL/Myrkildicary/Mutated/Anthropomorphic/Upyr.md'), 'eras/citadel/myrkildicary/mutated/anthropomorphic/upyr');
  assert.equal(vaultSourceSlug('Eras/SMOG/Myrkildicary/Purespawn/Environmental/Example.md'), 'eras/smog/myrkildicary/purespawn/environmental/example');
  assert.equal(vaultSourceSlug('Eras/CITADEL/Bestiary/Natural Animal.md'), 'eras/citadel/bestiary/natural-animal');
});
