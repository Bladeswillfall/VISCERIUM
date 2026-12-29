import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { parseRelationshipTree } from '../scripts/relationship-tree.mjs';
import { layoutRelationshipGraph, relationshipSegmentStyle } from '../src/lib/relationship-layout.mjs';

test('ELK routes the authored Myrkild relationships without manual positions', async () => {
  const source = await readFile(new URL('../../Vault/Lore/Myrkildicary/Myrkild.md', import.meta.url), 'utf8');
  const block = source.match(/```mermaid\n([\s\S]*?)```/)[1];
  const graph = parseRelationshipTree(block);
  assert.equal(graph.layout, undefined);
  const result = await layoutRelationshipGraph(graph, { accent: graph.accent });
  assert.equal(Object.keys(result.nodes).length, graph.nodes.length);
  assert.equal(Object.keys(result.edges).length, graph.edges.length);
  assert.deepEqual(result.accent, ['X', 'I', 'L', 'T']);
  for (const edge of graph.edges) {
    const route = result.edges[edge.source + '-' + edge.target];
    assert.ok(route.points.length >= 2);
    assert.ok(route.points.every(p => p.every(Number.isFinite)));
    assert.ok(route.label.every(Number.isFinite));
    for (let i = 1; i < route.points.length; i++) {
      const [x, y] = route.points[i];
      const [px, py] = route.points[i - 1];
      assert.ok(Math.abs(x - px) < 0.001 || Math.abs(y - py) < 0.001, 'orthogonal route');
    }
  }
});

test('Cytoscape segment conversion retains endpoints and right-angle bends', () => {
  const points = [[0, 20], [0, 50], [100, 50], [100, 80]];
  const style = relationshipSegmentStyle(points, [0, 0], [100, 100]);
  assert.equal(style['source-endpoint'], '0px 20px');
  assert.equal(style['target-endpoint'], '0px -20px');
  const weights = style['segment-weights'].split(' ').map(Number);
  const distances = style['segment-distances'].split(' ').map(Number);
  const length = Math.hypot(100,60);
  for (let i = 0; i < weights.length; i++) {
    const x = weights[i]*100 - distances[i]*60/length;
    const y = 20 + weights[i]*60 + distances[i]*100/length;
    assert.ok(Math.abs(x - points[i+1][0]) < 0.001);
    assert.ok(Math.abs(y - points[i+1][1]) < 0.001);
  }
});

test('a simple hierarchy has compact rank spacing and inline edge labels', async () => {
  const graph = {
    nodes: [{ id: 'A', title: 'Source' }, { id: 'B', title: 'Target' }],
    edges: [{ source: 'A', target: 'B', label: 'Transformation' }],
  };
  const result = await layoutRelationshipGraph(graph);
  const route = result.edges['A-B'];
  const gap = result.nodes.B[1] - result.nodes.A[1] - (result.nodeSizes.A[1] + result.nodeSizes.B[1]) / 2;
  assert.ok(gap <= 110, 'a short labelled edge should not create an oversized rank gap');
  const [x, y] = route.label;
  assert.ok(route.points.slice(1).some(([bx, by], i) => {
    const [ax, ay] = route.points[i];
    return (Math.abs(ax - bx) < 0.001 && Math.abs(x - ax) < 2 && y >= Math.min(ay, by) - 2 && y <= Math.max(ay, by) + 2)
      || (Math.abs(ay - by) < 0.001 && Math.abs(y - ay) < 2 && x >= Math.min(ax, bx) - 2 && x <= Math.max(ax, bx) + 2);
  }), 'the label centre should lie on its connector');
});

test('forks and joins share attachment points without merging relationship identities', async () => {
  const graph = {
    nodes: ['A', 'B', 'C', 'D'].map(id => ({ id, title: id })),
    edges: [
      { source: 'A', target: 'B', label: 'Left' },
      { source: 'A', target: 'C', label: 'Right' },
      { source: 'B', target: 'D', label: 'First' },
      { source: 'C', target: 'D', label: 'Second' },
    ],
  };
  const { nodes, edges } = await layoutRelationshipGraph(graph);
  assert.equal(Object.keys(edges).length, 4);
  assert.deepEqual(edges['A-B'].points[0], edges['A-C'].points[0]);
  assert.deepEqual(edges['B-D'].points.at(-1), edges['C-D'].points.at(-1));
  assert.equal(nodes.B[1], nodes.C[1], 'siblings occupy the same rank');
  assert.ok(nodes.B[0] < nodes.C[0], 'model order is preferred when there are no crossings');
});

test('a leading chain sits centrally above its first branching rank', async () => {
  const graph = {
    nodes: ['Root', 'Second', 'Third', 'Left', 'Middle', 'Right'].map(id => ({ id, title: id })),
    edges: [
      { source: 'Root', target: 'Second', label: 'First stage' },
      { source: 'Second', target: 'Third', label: 'Second stage' },
      { source: 'Third', target: 'Left', label: 'Left branch' },
      { source: 'Third', target: 'Middle', label: 'Middle branch' },
      { source: 'Third', target: 'Right', label: 'Right branch' },
    ],
  };
  const result = await layoutRelationshipGraph(graph);
  const branches = ['Left', 'Middle', 'Right'].map(id => result.nodes[id][0]);
  const centre = (Math.min(...branches) + Math.max(...branches)) / 2;
  for (const id of ['Root', 'Second', 'Third']) {
    assert.ok(Math.abs(result.nodes[id][0] - centre) <= result.nodeSizes[id][0] / 4,
      id + ' is aligned above the centre of the first branching rank');
  }
  assert.equal(Object.keys(result.edges).length, graph.edges.length);
});
