import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryCategory, relatedReading } from '../src/lib/discovery.mjs';
import { filterTelescopeFacets, telescopeFacetOptions } from '../src/lib/search/telescope-scope.mjs';

const article = (id, data = {}) => ({ id, data: { title: id.split('/').at(-1), status: 'published', type: 'article', ...data } });
test('categories follow route folders and existing era sidebar taxonomy', () => {
  assert.equal(discoveryCategory({ type: 'faction' }, 'eras/citadel/okse'), 'Nations');
  assert.equal(discoveryCategory({}, 'eras/citadel/weapons/sword'), 'Weapons & Armour');
  assert.equal(discoveryCategory({}, 'the-wyrd/resonance'), 'The Wyrd');
});
test('facets combine before ranking and use only the scoped catalogue', () => {
  const pages = [{ path: 'a' }, { path: 'b' }, { path: 'c' }];
  const metadata = { a: { category: 'Nations', type: 'faction' }, b: { category: 'Nations', type: 'location' }, c: { category: 'Bestiary', type: 'species' } };
  assert.deepEqual(filterTelescopeFacets(pages, metadata, { category: 'Nations', type: 'location' }), [pages[1]]);
  assert.deepEqual(telescopeFacetOptions(pages.slice(0, 2), metadata, 'category'), ['Nations']);
});
test('related reading ranks shared links, excludes direct links and other historical eras', () => {
  const source = article('eras/citadel/nations/okse', { tags: ['war'], references: [{ href: '/shared/' }, { href: '/eras/citadel/nations/direct/' }] });
  const shared = article('eras/citadel/nations/shared', { references: [{ href: '/shared/' }] });
  const tagged = article('eras/citadel/nations/tagged', { tags: ['war'] });
  const direct = article('eras/citadel/nations/direct', { tags: ['war'] });
  const otherEra = article('eras/smog/nations/other', { tags: ['war'] });
  const draft = article('eras/citadel/nations/draft', { draft: true, tags: ['war'] });
  assert.deepEqual(relatedReading(source, [source, tagged, direct, otherEra, draft, shared]).map((item) => item.title), ['shared', 'tagged']);
  assert.deepEqual(relatedReading(article('unrelated'), [tagged]), []);
});
