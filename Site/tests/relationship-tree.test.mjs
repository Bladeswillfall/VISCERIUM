import assert from 'node:assert/strict';
import test from 'node:test';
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
