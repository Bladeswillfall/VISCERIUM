import assert from 'node:assert/strict';
import test from 'node:test';
import { outputExtension } from '../scripts/sync-public-notes.mjs';
import { hasRelationshipTree, parseRelationshipTree, transformRelationshipTrees } from '../scripts/relationship-tree.mjs';

const body = 'flowchart TD\n%% codex-relationship-tree\nA["Exposure"]\nB["Infested host"]\nA -->|Colonisation| B\n';
const block = '```mermaid\n' + body + '```';

test('a marked diagram compiles into the article relationship renderer with directed edges', () => {
  assert.equal(hasRelationshipTree(block), true);
  const { content, used } = transformRelationshipTrees('Before\n\n' + block + '\n\nAfter');
  assert.equal(used, true);
  const payload = content.match(/<RelationshipGraph graph=\{(.*?)\} embedded \/>/);
  assert.ok(payload);
  assert.deepEqual(JSON.parse(payload[1]), {
    nodes: [{ id: 'A', title: 'Exposure' }, { id: 'B', title: 'Infested host' }],
    edges: [{ source: 'A', target: 'B', label: 'Colonisation', directed: true }],
  });
  assert.ok(content.startsWith('Before'));
  assert.ok(content.endsWith('After'));
});

test('ordinary Mermaid and fenced examples are not compiled', () => {
  const ordinary = block.replace('%% codex-relationship-tree\n', '');
  const example = '````markdown\n' + block + '\n````';
  for (const markdown of [ordinary, example]) {
    assert.equal(hasRelationshipTree(markdown), false);
    assert.deepEqual(transformRelationshipTrees(markdown), { content: markdown, used: false });
  }
});

test('invalid endpoints and unsupported syntax fail instead of silently losing edges', () => {
  assert.throws(() => parseRelationshipTree(body.replace(' B\n', ' C\n')), /Unknown relationship tree endpoint/);
  assert.throws(() => parseRelationshipTree(body + 'B -.-> A\n'), /Unsupported relationship tree line/);
  assert.throws(() => transformRelationshipTrees(block + '\n\n' + block), /Only one embedded relationship tree/);
});

test('authored geometry preserves the semantic edges and rejects incomplete or diagonal routes', () => {
  const layout = { width: 300, height: 200, nodes: { A: [150, 50], B: [150, 150] }, accent: ['B'], edges: {
    'A-B': { points: [[150, 77], [150, 123]], label: [150, 100] },
  } };
  const withLayout = value => body.replace('A["Exposure"]', '%% codex-layout ' + JSON.stringify(value) + '\nA["Exposure"]');
  assert.deepEqual(parseRelationshipTree(withLayout(layout)).layout, layout);
  assert.throws(() => parseRelationshipTree(withLayout({ ...layout, edges: {} })), /invalid layout route/);
  assert.throws(() => parseRelationshipTree(withLayout({ ...layout, edges: {
    'A-B': { points: [[150, 77], [160, 123]], label: [150, 100] },
  } })), /Non-orthogonal/);
});

test('note sync selects MDX only for supported article features or an MDX source', () => {
  assert.equal(outputExtension('Fixture.md', 'Ordinary lore.'), '.md');
  assert.equal(outputExtension('Fixture.mdx', 'Ordinary lore.'), '.mdx');
  assert.equal(outputExtension('Fixture.md', '[Calendar:1]'), '.mdx');
  assert.equal(outputExtension('Fixture.md', block), '.mdx');
  assert.equal(outputExtension('Fixture.md', block.replace('%% codex-relationship-tree\n', '')), '.md');
});

test('diagram article references use the contextual article resolver', () => {
  const linked = body.replace('A["Exposure"]', '%% codex-link A [[Purespawn]]\nA["Exposure"]');
  const parsed = parseRelationshipTree(linked);
  assert.equal(parsed.nodes[0].article, 'Purespawn');
  const { content } = transformRelationshipTrees('~~~mermaid\n' + linked + '~~~', target =>
    target === 'Purespawn' ? '/myrkildicary/purespawn/' : null);
  const payload = JSON.parse(content.match(/<RelationshipGraph graph=\{(.*?)\} embedded \/>/)[1]);
  assert.deepEqual(payload.nodes[0], { id: 'A', title: 'Exposure', page: '/myrkildicary/purespawn/' });
  assert.equal(payload.nodes[1].page, undefined);
  assert.throws(() => transformRelationshipTrees('~~~mermaid\n' + linked + '~~~'), /Unresolved relationship tree article/);
  assert.throws(() => parseRelationshipTree(linked.replace('codex-link A ', 'codex-link Z ')), /Unknown relationship tree link node/);
});
