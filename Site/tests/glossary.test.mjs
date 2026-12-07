import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGlossary, remarkGlossaryVariables } from '../src/lib/glossary.mjs';

const entry = { id: 'example', term: 'Example', type: 'definition', category: 'Terms', era: 'Universal', definition: 'A definition.' };

test('rejects duplicate IDs, unsafe article destinations and incomplete definitions', () => {
  assert.throws(() => validateGlossary([entry, entry]), /Duplicate/);
  assert.throws(() => validateGlossary([{ ...entry, href: '//external.example/' }]), /Invalid/);
  assert.throws(() => validateGlossary([{ ...entry, definition: '' }]), /Invalid/);
  assert.equal(validateGlossary([entry]).get('example').definition, 'A definition.');
});

test('inserts the canonical term and definition without changing ordinary links or code', () => {
  const link = { type: 'link', url: 'var:muld', children: [] };
  const alias = { type: 'link', url: 'var:resonance', children: [{ type: 'text', value: 'the practice' }] };
  const code = { type: 'inlineCode', value: '[](var:muld)' };
  const ordinary = { type: 'link', url: '/article/', children: [{ type: 'text', value: 'Article' }] };
  remarkGlossaryVariables()({ children: [link, alias, code, ordinary] }, {});
  assert.equal(link.url, '/glossary/#muld');
  assert.equal(link.children[0].value, 'Muld');
  assert.match(link.data.hProperties['data-smart-tooltip'], /solid matter/);
  assert.equal(alias.children[0].value, 'the practice');
  assert.equal(code.value, '[](var:muld)');
  assert.equal(ordinary.url, '/article/');
  assert.throws(() => remarkGlossaryVariables()({ children: [{ type: 'link', url: 'var:missing', children: [] }] }, { path: 'article.md' }), /Unknown glossary variable.*article.md/);
});
