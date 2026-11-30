import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSiteGraph, hasAuthoredIndexContent } from '../src/lib/site-graph.mjs';
import { INDEX_TREE_ROOT, visibleIndexTree } from '../src/lib/index-tree.mjs';

test('builds compact page and link graph data while keeping tags as page metadata', () => {
  const graph = buildSiteGraph([
    {
      id: 'alpha.md',
      body: '[Beta](/beta/#section)\n<a href="/beta/">Beta again</a>\n[Tag](/tags/lore/)\n[Image](/images/banner/)',
      data: {
        title: 'Alpha',
        status: 'published',
        type: 'article',
        tags: ['Lore', 'Lore'],
        referencedIn: [],
      },
    },
    {
      id: 'beta.md',
      body: '',
      data: {
        title: 'Beta',
        status: 'published',
        type: 'faction',
        tags: ['Places'],
        links: ['alpha/'],
        referencedIn: [{ title: 'Alpha', href: '/alpha/', type: 'article' }],
      },
    },
    {
      id: 'tags/lore/index.md',
      body: '[Alpha](/alpha/)',
      data: {
        title: '#Lore',
        status: 'published',
        slug: 'tags/lore',
        type: 'category',
      },
    },
    {
      id: 'images/banner.md',
      body: '[Alpha](/alpha/)',
      data: {
        title: 'Banner',
        status: 'published',
        slug: 'images/banner',
        type: 'image',
      },
    },
    {
      id: 'maps/world.md',
      body: '[Alpha](/alpha/)',
      data: {
        title: 'World map',
        status: 'published',
        slug: 'maps/world',
        type: 'map',
      },
    },
    {
      id: 'unpublished.md',
      body: '[Alpha](/alpha/)',
      data: { title: 'Unpublished', status: 'draft', type: 'article' },
    },
    {
      id: 'draft.md',
      body: '[Alpha](/alpha/)',
      data: { title: 'Draft', status: 'published', type: 'article', draft: true },
    },
  ]);

  assert.deepEqual(graph.nodes, [
    { id: '/alpha/', title: 'Alpha', href: '/alpha/', tags: ['Lore'], kind: 'page', type: 'article' },
    { id: '/beta/', title: 'Beta', href: '/beta/', tags: ['Places'], kind: 'page', type: 'faction' },
  ]);
  assert.deepEqual(graph.edges, [
    { source: '/alpha/', target: '/beta/', kind: 'link' },
    { source: '/beta/', target: '/alpha/', kind: 'link' },
  ]);
  assert.equal(graph.nodes.some(({ kind }) => kind === 'tag'), false);
  assert.equal(graph.edges.some(({ kind }) => kind === 'tag'), false);
});

test('ignores missing targets, self-links, comments, code, and external URLs', () => {
  const graph = buildSiteGraph([{
    id: 'alpha.md',
    body: '[Self](/alpha/) [Missing](/missing/) [External](https://example.com)\n<!-- [Hidden](/beta/) -->\n`[Code](/beta/)`',
    data: { title: 'Alpha', status: 'published', type: 'article' },
  }]);
  assert.deepEqual(graph.edges, []);
});

test('Index includes authored category and era pages, but not generated navigation or media', () => {
  const entry = (id, type, extra = {}, body = '') => ({
    id, body, data: { title: id, type, status: 'published', ...extra },
  });
  const graph = buildSiteGraph([
    entry('eras/citadel', 'era', { indexContent: true, sourcePath: 'CITADEL.md', timelinePage: true }, '[Generated list](/eras/citadel/isolated/)'),
    entry('eras/citadel/isolated', 'faction'),
    entry('eras/citadel/events', 'category'),
    entry('the-wyrd', 'category', { indexContent: true, sourcePath: 'The Wyrd.md', references: [{ href: '/eras/citadel/' }] }),
    entry('images/banner', 'image'),
    entry('maps/world', 'map'),
    entry('eras/citadel/tags/lore', 'article'),
    entry('meta-content/policy', 'article'),
  ]);
  assert.deepEqual(graph.nodes.map((node) => node.id).sort(), ['/eras/citadel/', '/eras/citadel/isolated/', '/the-wyrd/']);
  assert.deepEqual(graph.edges, [{ source: '/the-wyrd/', target: '/eras/citadel/', kind: 'link' }]);
  assert.deepEqual(graph.tree.nodes.filter((node) => node.kind === 'page').map((node) => node.id).sort(),
    ['/eras/citadel/', '/eras/citadel/isolated/', '/the-wyrd/']);
  assert.ok(graph.tree.edges.some((edge) => edge.source === '/eras/citadel/nations/' && edge.target === '/eras/citadel/isolated/'));
  assert.ok(graph.tree.nodes.some((node) => node.id === '/eras/' && node.kind === 'branch' && !node.href));
});

test('authored category eligibility ignores headings, comments and navigation-only links', () => {
  assert.equal(hasAuthoredIndexContent('# Title\n<!-- comment -->\n- [Page](/page/)'), false);
  assert.equal(hasAuthoredIndexContent('A short piece of lore.'), true);
  assert.equal(hasAuthoredIndexContent('import EraPrimer from "./EraPrimer.astro";\n<EraPrimer primer={{}} />'), true);
});

test('tree expansion reveals children without exposing collapsed descendants', () => {
  const graph = buildSiteGraph([
    { id: 'eras/citadel', data: { status: 'published', type: 'era', indexContent: true } },
    { id: 'eras/citadel/events/arrival', data: { status: 'published', type: 'event' } },
  ]);
  const expanded = new Set([INDEX_TREE_ROOT, '/eras/']);
  assert.deepEqual(visibleIndexTree(graph.tree, expanded).nodes.map((node) => node.id),
    [INDEX_TREE_ROOT, '/eras/', '/eras/citadel/']);
  expanded.add('/eras/citadel/');
  expanded.add('/eras/citadel/events/');
  assert.ok(visibleIndexTree(graph.tree, expanded).nodes.some((node) => node.id === '/eras/citadel/events/arrival/'));
  expanded.delete('/eras/');
  assert.deepEqual(visibleIndexTree(graph.tree, expanded).nodes.map((node) => node.id), [INDEX_TREE_ROOT, '/eras/']);
});
