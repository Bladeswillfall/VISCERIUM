import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitScales } from '../src/lib/unit-scales.mjs';
import { selectSidebarUnitProfile, unitReferenceScales } from '../src/lib/unit-reference-card.mjs';

const entity = {
  title: 'Test entity',
  status: 'published',
  type: 'myrkild-unit',
  unit_id: 'TEST-001',
  profile_scope: 'entity',
  unit_class: 'myrkild',
  era: 'CITADEL',
  myrkild_species: 'Wrath',
  physical_scale: 'huge',
  engagement: 'melee',
  primary_role: 'hunter',
  threat_rating: 6,
  protection: 'standard',
  mobility: 'high',
};

test('published entity cards use the existing unit fields and stat scales', () => {
  const card = selectSidebarUnitProfile(entity);
  assert.equal(card.context, 'Wrath');
  assert.deepEqual(card.identity, ['Myrkild', 'Melee', 'Hunter']);
  assert.deepEqual(card.details, [{ label: 'Scale', value: 'Huge' }]);
  assert.deepEqual(card.stats.map((stat) => stat.numeral), ['6', '2', '3']);
  assert.deepEqual(card.stats.map((stat) => stat.detail), ['Apex', 'Standard', 'High']);
});

test('ordinary articles and private profiles leave the sidebar artwork unchanged', () => {
  assert.equal(selectSidebarUnitProfile({ status: 'published', type: 'character' }), null);
  assert.equal(selectSidebarUnitProfile({ ...entity, status: 'draft' }), null);
});

test('only a unique published unit ID can resolve a linked reference', () => {
  const article = { status: 'published', type: 'character', sidebar: { unitProfile: 'TEST-001' } };
  const entries = (items) => items.map((data) => ({ data }));
  assert.equal(selectSidebarUnitProfile(article, entries([entity])).title, entity.title);
  assert.equal(selectSidebarUnitProfile(article, entries([{ ...entity, status: 'draft' }])), null);
  assert.equal(selectSidebarUnitProfile(article, entries([entity, entity])), null);
  assert.equal(selectSidebarUnitProfile(article, []), null);
});

test('unknown stats stay unknown and explicit zero stays zero', () => {
  const outsideScale = Math.max(...unitScales.threat.levels.map(level => level.value)) + 1;
  for (const threat_rating of [undefined, null, '', ' ', false, [], 'unknown', -1, outsideScale, 1.5]) {
    const card = selectSidebarUnitProfile({ ...entity, threat_rating, protection: null, mobility: 'unknown' });
    assert.deepEqual(card.stats.map((stat) => stat.numeral), ['?', '?', '?']);
  }
  assert.equal(selectSidebarUnitProfile({ ...entity, threat_rating: 0 }).stats[0].numeral, '0');
  assert.equal(selectSidebarUnitProfile({ ...entity, threat_rating: '5' }).stats[0].numeral, '5');
});

test('formation cards show composition and formation rather than entity scale', () => {
  const card = selectSidebarUnitProfile({
    ...entity, type: 'faction', profile_scope: 'unit', composition: '4 constructs', formation_scale: 'element',
  });
  assert.deepEqual(card.details, [
    { label: 'Composition', value: '4 constructs' },
    { label: 'Formation', value: 'Element' },
  ]);
});

test('reference guide uses the same selected ordinal values as the card', () => {
  const rows = unitReferenceScales(selectSidebarUnitProfile(entity));
  assert.deepEqual(rows.map(row => [row.key, row.current.label]), [
    ['scale', 'Huge'], ['threat', 'Apex'], ['protection', 'Standard'], ['mobility', 'High'],
  ]);
  for (const row of rows) assert.deepEqual(row.levels, unitScales[row.key].levels);
  assert.equal(rows[1].current.glossaryId, 'unit-threat-6');
  assert.equal(rows[1].current.numeral, '6');
  assert.equal(rows[2].current.numeral, '2');
  assert.equal(rows[3].current.numeral, '3');
  for (const level of rows[1].levels) assert.equal(level.glossaryId, 'unit-threat-' + level.value);
});

test('reference guide separates formation from physical scale and never guesses unknown values', () => {
  const rows = unitReferenceScales(selectSidebarUnitProfile({
    ...entity, profile_scope: 'unit', formation_scale: 'major-formation',
    threat_rating: null, protection: 'unknown', mobility: 'static',
  }));
  assert.equal(rows[0].key, 'formation');
  assert.equal(rows[0].current.label, 'Major Formation');
  assert.equal(rows[1].current, null);
  assert.equal(rows[2].current, null);
  assert.equal(rows[3].current.value, 'static');
  assert.equal(unitReferenceScales(null).length, 0);
});
