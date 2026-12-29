import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import matter from 'gray-matter';
import { compileUnitScales } from '../src/lib/unit-scales.mjs';
import { selectSidebarUnitProfile, unitReferenceScales } from '../src/lib/unit-reference-card.mjs';

const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('Tools/obsidian-viscerium-unit-cards/src/main.js', root), 'utf8');
const runtime = readFileSync(new URL('Vault/.obsidian/plugins/viscerium-unit-cards/main.js', root), 'utf8');
const context = { require: () => ({ Plugin: class {}, BasesView: class {} }), module: { exports: {} } };
vm.createContext(context);
vm.runInContext(source + '\nthis.resolveProfileForTest = resolveProfile;', context);
const scales = matter(readFileSync(new URL('Vault/System/Unit Scales.md', root), 'utf8')).data.scales;
const nextThreat = Math.max(...scales.threat.groups.flatMap(group => group.levels.map(level => level.value))) + 1;
const profile = (frontmatter, registry = scales) => context.resolveProfileForTest(frontmatter, { basename: 'Test' }, registry);

test('checked-in unit card runtime matches source', () => assert.equal(runtime, source));
test('unknown threat does not imply a noncombatant', () => {
  for (const threat_rating of [null, undefined, '', ' ', false, [], 'unknown', -1, nextThreat, 1.5]) {
    assert.equal(profile({ threat_rating }).threat, null);
  }
  assert.equal(profile({ threat_rating: 0 }).threat, 0);
  assert.equal(profile({ threat_rating: '5' }).threat, 5);
});
test('entity scope and ecological role remain explicit', () => {
  const result = profile({ title: 'Example', type: 'myrkild-unit', profile_scope: 'entity', unit_class: 'myrkild', primary_role: 'engineering', physical_scale: 'colossal', threat_rating: 7, description: 'An excavating construct.' });
  assert.equal(result.scope, 'entity');
  assert.equal(result.role, 'engineering');
  assert.equal(result.physicalScale, 'colossal');
  assert.equal(result.threat, 7);
  assert.equal(result.description, 'An excavating construct.');
});

test('a scale extension drives Obsidian, the website card, Storyteller and glossary from the same note', () => {
  const extended = structuredClone(scales);
  const extensionId = `unit-threat-${nextThreat}`;
  extended.threat.groups.push({ id: extensionId, definition: 'Test extension.', levels: [{ value: nextThreat, label: 'Test extension', numeral: String(nextThreat), color: '#110011' }] });
  extended.protection.groups.push({ id: 'unit-protection-test', term: 'Protection 5: Test', definition: 'Test extension.', levels: [{ value: 'test', label: 'Test protection', numeral: '5' }] });
  extended.scale.groups.push({ id: 'unit-scale-test', term: 'Physical scale: Test', definition: 'Test extension.', levels: [{ value: 'test', label: 'Test size' }] });
  const fm = { title: 'Test', status: 'published', type: 'myrkild-unit', profile_scope: 'entity', physical_scale: 'test', threat_rating: nextThreat, protection: 'test', mobility: 'standard' };
  const obsidian = profile(fm, extended);
  const registry = compileUnitScales(extended);
  const website = selectSidebarUnitProfile(fm, [], registry.scales);
  assert.equal(obsidian.threatLevel.label, 'Test extension');
  assert.equal(website.stats[0].numeral, String(nextThreat));
  assert.equal(website.stats[0].detail, obsidian.threatLevel.label);
  assert.equal(website.threatColor, '#110011');
  assert.equal(website.threatColor, obsidian.threatLevel.color);
  assert.equal(obsidian.protection.numeral, '5');
  assert.equal(website.stats[1].numeral, '5');
  assert.equal(website.details[0].value, 'Test size');
  assert.equal(website.details[0].value, obsidian.physicalLevel.label);
  assert.equal(unitReferenceScales(website)[1].current.glossaryId, extensionId);
  assert.equal(unitReferenceScales(website)[1].levels.at(-1).label, 'Test extension');
  assert.ok(registry.entries.some(entry => entry.id === extensionId && entry.definition === 'Test extension.' && entry.term === `Threat ${nextThreat}: Test extension`));
});

test('duplicate level keys fail the scale compiler rather than silently choosing a rating', () => {
  const invalid = structuredClone(scales);
  invalid.threat.groups.push({ ...invalid.threat.groups[0], id: 'unit-threat-duplicate' });
  assert.throws(() => compileUnitScales(invalid), /Duplicate UNIT level/);
});

test('pentadic registry supplies unique paths for every current positive rating and preserves zero', () => {
  const values = Object.values(scales.pentadic);
  assert.equal(new Set(values).size, values.length);
  assert.equal(scales.pentadic['0'], undefined);
  for (const key of ['threat', 'protection', 'mobility']) {
    for (const group of scales[key].groups) {
      for (const level of group.levels) {
        const value = level.numeral ?? level.label;
        if (Number(value) > 0 && Number(value) <= 50) assert.ok(scales.pentadic[value], key + ' ' + value);
      }
    }
  }
});
