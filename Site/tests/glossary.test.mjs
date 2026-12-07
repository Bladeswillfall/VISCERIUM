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
test('renders canonical variables and custom labels without changing code or ordinary links', async () => {
  const { html } = await markdownToHtml('[](var:muld) [the practice](var:resonance) `[](var:muld)` [Article](/article/)', { mdastPlugins: [glossaryVariablesPlugin()] });
  assert.match(html, /href="\/glossary\/#muld"/);
  assert.match(html, /data-smart-tooltip="Muld: [^"]*solid matter/);
  assert.match(html, />Muld<\/a>/);
  assert.match(html, />the practice<\/a>/);
  assert.match(html, /<code>\[\]\(var:muld\)<\/code>/);
  assert.match(html, /href="\/article\/">Article<\/a>/);
});
test('unknown variable IDs report an error', async () => {
  await assert.rejects(async () => markdownToHtml('[](var:missing)', { mdastPlugins: [glossaryVariablesPlugin()] }), /Unknown glossary variable/);
});
