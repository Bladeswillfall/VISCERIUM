import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from 'satteri';
import { validateGlossary, glossaryVariablesPlugin } from '../src/lib/glossary.mjs';
const entry = { id: 'example', term: 'Example', type: 'definition', category: 'Terms', era: 'Universal', definition: 'A definition.' };
test('rejects duplicate IDs, unsafe destinations and incomplete definitions', () => {
  assert.throws(() => validateGlossary([entry, entry]), /Duplicate/);
  assert.throws(() => validateGlossary([{ ...entry, href: '//external.example/' }]), /Invalid/);
  assert.throws(() => validateGlossary([{ ...entry, definition: '' }]), /Invalid/);
  assert.equal(validateGlossary([entry]).get('example').definition, 'A definition.');
});
test('accepts optional dictionary fields and rejects empty or non-string values', () => {
  const lexical = { ...entry, syllabification: 'ex·am·ple', pronunciation: '/ɪɡˈzɑːmpəl/', partOfSpeech: 'noun' };
  assert.deepEqual(validateGlossary([lexical]).get('example'), lexical);
  for (const field of ['syllabification', 'pronunciation', 'partOfSpeech']) {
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
