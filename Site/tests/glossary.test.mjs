import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from 'satteri';
import { validateGlossary, glossaryVariablesPlugin, resolveGlossaryArticles, glossaryVariables } from '../src/lib/glossary.mjs';
import { selectSidebarUnitProfile, unitReferenceScales } from '../src/lib/unit-reference-card.mjs';
const entry = { id: 'example', term: 'Example', type: 'definition', category: 'Terms', era: 'Universal', definition: 'A definition.' };
test('rejects duplicate IDs, unsafe destinations and incomplete definitions', () => {
  assert.throws(() => validateGlossary([entry, entry]), /Duplicate/);
  assert.throws(() => validateGlossary([{ ...entry, href: '//external.example/' }]), /Invalid/);
  assert.throws(() => validateGlossary([{ ...entry, definition: '' }]), /Invalid/);
  assert.equal(validateGlossary([entry]).get('example').definition, 'A definition.');
});
test('accepts optional dictionary fields and rejects empty or non-string values', () => {
  const lexical = { ...entry, syllabification: 'ex·am·ple', pronunciation: '/ɪɡˈzɑːmpəl/', phoneticPronunciation: 'ig-ZAHM-pul', partOfSpeech: 'noun' };
  assert.deepEqual(validateGlossary([lexical]).get('example'), lexical);
  for (const field of ['syllabification', 'pronunciation', 'phoneticPronunciation', 'partOfSpeech']) {
    assert.throws(() => validateGlossary([{ ...entry, [field]: ' ' }]), /Invalid/);
    assert.throws(() => validateGlossary([{ ...entry, [field]: 123 }]), /Invalid/);
  }
});
test('renders canonical variables and custom labels without changing code or ordinary links', async () => {
  const { html } = await markdownToHtml('[](var:muld) [the practice](var:resonance) `[](var:muld)` [Article](/article/)', { mdastPlugins: [glossaryVariablesPlugin()] });
  assert.match(html, /href="\/glossary\/#muld"/);
  assert.match(html, /data-smart-tooltip="[^"]*solid matter/);
  assert.match(html, /data-glossary-term="Muld"/);
  assert.match(html, /data-glossary-part-of-speech="noun"/);
  assert.match(html, /data-glossary-pronunciation="\/muld\/"/);
  assert.match(html, />Muld<\/a>/);
  assert.match(html, />the practice<\/a>/);
  assert.match(html, /<code>\[\]\(var:muld\)<\/code>/);
  assert.match(html, /href="\/article\/">Article<\/a>/);
});
test('unknown variable IDs report an error', async () => {
  await assert.rejects(async () => markdownToHtml('[](var:missing)', { mdastPlugins: [glossaryVariablesPlugin()] }), /Unknown glossary variable/);
});

test('article-backed glossary definitions follow published frontmatter', () => {
  const entries = [{ id: 'muld', source: 'The Wyrd/Muld.md', type: 'definition', category: 'Resonance' }];
  const data = { title: 'Muld', description: 'Updated definition.', status: 'published', era: 'Universal', pronunciation: '/muld/' };
  assert.deepEqual(resolveGlossaryArticles(entries, () => data), [{
    id: 'muld', type: 'definition', category: 'Resonance', term: 'Muld',
    definition: 'Updated definition.', era: 'Universal', pronunciation: '/muld/', href: '/the-wyrd/muld/',
  }]);
  assert.equal(resolveGlossaryArticles(entries, () => ({ ...data, phoneticPronunciation: 'muld' }))[0].phoneticPronunciation, 'muld');
  assert.deepEqual(resolveGlossaryArticles(entries, () => ({ ...data, status: 'draft' })), []);
});

test('phonetic pronunciation is separate from the definition and optional', async () => {
  const { html } = await markdownToHtml('[](var:seravax) [](var:zambora) [](var:nareth)', { mdastPlugins: [glossaryVariablesPlugin()] });
  assert.match(html, /data-glossary-phonetic-pronunciation="seh-RAH-vash"/);
  assert.match(html, /data-glossary-phonetic-pronunciation="zam-BOH-rah"/);
  assert.doesNotMatch(html, /data-smart-tooltip="[^"]*Pronounced/);
  assert.equal((html.match(/data-glossary-phonetic-pronunciation=/g) ?? []).length, 2);
});

test('every unit reference scale and level resolves to a shared glossary definition', () => {
  for (const profile_scope of ['entity', 'unit']) {
    const profile = selectSidebarUnitProfile({ title: 'Test', status: 'published', type: 'myrkild-unit', profile_scope });
    for (const row of unitReferenceScales(profile)) {
      assert.ok(glossaryVariables.get(row.glossaryId)?.definition, row.glossaryId);
      for (const level of row.levels) assert.ok(glossaryVariables.get(level.glossaryId)?.definition, level.glossaryId);
    }
  }
  assert.ok(glossaryVariables.get('unit-unknown')?.definition);
});
