import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('Tools/obsidian-viscerium-unit-cards/src/main.js', root), 'utf8');
const runtime = readFileSync(new URL('Vault/.obsidian/plugins/viscerium-unit-cards/main.js', root), 'utf8');
const context = { require: () => ({ Plugin: class {}, BasesView: class {} }), module: { exports: {} } };
vm.createContext(context);
vm.runInContext(source + '\nthis.resolveProfileForTest = resolveProfile;', context);
const profile = (frontmatter) => context.resolveProfileForTest(frontmatter, { basename: 'Test' });

test('checked-in unit card runtime matches source', () => assert.equal(runtime, source));
test('unknown threat does not imply a noncombatant', () => {
  for (const threat_rating of [null, undefined, '', ' ', false, [], 'unknown', -1, 11, 1.5]) {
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
