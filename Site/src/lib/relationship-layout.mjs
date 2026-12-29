// Shared layout geometry for static article schematics and the Cytoscape explorer.
// ELK is loaded only when a hierarchical layout is requested in the browser.
export function wrapRelationshipLabel(text, limit) {
  const lines = [];
  for (const word of String(text ?? '').trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last && last.length + word.length + 1 <= limit) lines[lines.length - 1] += ' ' + word;
    else lines.push(word);
  }
  return lines;
}

const asPoint = ({ x, y }) => [x, y];
const edgeKey = edge => edge.id ?? edge.source + '-' + edge.target;

function edgeLabel(edge) {
  const lines = wrapRelationshipLabel(edge.label, 23);
  return { text: lines.join('\n'),
    layoutOptions: { 'elk.edgeLabels.placement': 'CENTER', 'elk.edgeLabels.inline': 'true' },
    width: Math.max(12, ...lines.map(line => line.length * 8)) + 12,
    height: lines.length * 16 + 8 };
}

// A tree may begin with several single-node ranks before its first fork.
// Measure actual nodes, not ELK's invisible long-edge routing nodes.
function openingRanks(result, direction) {
  const axis = direction === 'DOWN' ? 'y' : 'x';
  const size = direction === 'DOWN' ? 'height' : 'width';
  const ordered = [...result.children].sort((a, b) => a[axis] - b[axis]);
  const ranks = [];
  for (const node of ordered) {
    const last = ranks.at(-1);
    if (last && node[axis] < last.end - 0.001) {
      last.nodes.push(node.id);
      last.end = Math.max(last.end, node[axis] + node[size]);
    } else {
      ranks.push({ nodes: [node.id], end: node[axis] + node[size] });
    }
  }
  const fork = ranks.findIndex(rank => rank.nodes.length > 1);
  if (fork <= 0) return null;
  return { stem: ranks.slice(0, fork).flatMap(rank => rank.nodes), branches: ranks[fork].nodes };
}

function openingAlignment(result, opening, direction) {
  const axis = direction === 'DOWN' ? 'x' : 'y';
  const size = direction === 'DOWN' ? 'width' : 'height';
  const nodes = new Map(result.children.map(node => [node.id, node]));
  const branches = opening.branches.map(id => nodes.get(id));
  const centre = (Math.min(...branches.map(node => node[axis]))
    + Math.max(...branches.map(node => node[axis] + node[size]))) / 2;
  const stem = opening.stem.map(id => nodes.get(id)).map(node => node[axis] + node[size] / 2);
  // Reward centring the whole opening sequence as well as keeping it straight.
  return Math.max(...stem.map(position => Math.abs(position - centre)))
    + (Math.max(...stem) - Math.min(...stem));
}

async function layoutWithCentredOpening(engine, input, direction) {
  let best = await engine.layout(structuredClone(input));
  // ponytail: avoid extra full layout passes on very large interactive graphs.
  // A bounded search keeps layout latency predictable without manual coordinates.
  if (input.children.length > 80) return best;
  const opening = openingRanks(best, direction);
  if (!opening) return best;
  let score = openingAlignment(best, opening, direction);
  for (const strategy of ['LINEAR_SEGMENTS', 'SIMPLE', 'NETWORK_SIMPLEX']) {
    if (score < 1) break;
    const candidate = structuredClone(input);
    candidate.layoutOptions['elk.layered.nodePlacement.strategy'] = strategy;
    const result = await engine.layout(candidate);
    const alignment = openingAlignment(result, opening, direction);
    if (alignment < score - 0.001) {
      best = result;
      score = alignment;
    }
  }
  return best;
}

/** @param {any} graph
 * @param {{ direction?: 'DOWN' | 'RIGHT', accent?: string[] }} [options]
 */
export async function layoutRelationshipGraph(graph, { direction = 'DOWN', accent = [] } = {}) {
  const { default: ELK } = await import('elkjs/lib/elk.bundled.js');
  const engine = new ELK();
  const incoming = new Map();
  const outgoing = new Map();
  for (const edge of graph.edges) {
    incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
    outgoing.set(edge.source, (outgoing.get(edge.source) ?? 0) + 1);
  }
  // Preserve simple chains preferentially. Cross-links between branching
  // nodes have less influence on the main alignment.
  const straightness = edge => Number(incoming.get(edge.target) === 1) * 2
    + Number(outgoing.get(edge.source) === 1) * 2;
  const input = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.padding': '[top=28,left=28,bottom=28,right=28]',
      'elk.spacing.nodeNode': '54',
      'elk.spacing.edgeEdge': '18',
      'elk.spacing.edgeNode': '22',
      'elk.spacing.labelLabel': '12',
      'elk.spacing.edgeLabel': '4',
      'elk.layered.spacing.nodeNodeBetweenLayers': '24',
      'elk.layered.spacing.edgeNodeBetweenLayers': '12',
      'elk.layered.mergeEdges': 'true',
      'elk.layered.feedbackEdges': 'true',
      'elk.layered.considerModelOrder.strategy': 'PREFER_NODES',
      'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
      'elk.layered.nodePlacement.bk.edgeStraightening': 'IMPROVE_STRAIGHTNESS',
      'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED',
      'elk.layered.edgeLabels.sideSelection': 'SMART_DOWN',
    },
    children: graph.nodes.map(node => ({
      id: node.id,
      width: node.width ?? Math.max(208, ...wrapRelationshipLabel(node.title, 25).map(line => line.length * 9 + 20)),
      height: node.height ?? Math.max(54, wrapRelationshipLabel(node.title, 25).length * 18 + 18),
    })),
    edges: graph.edges.map(edge => ({
      id: edgeKey(edge), sources: [edge.source], targets: [edge.target],
      layoutOptions: { 'elk.layered.priority.straightness': String(straightness(edge)) },
      labels: edge.label ? [edgeLabel(edge)] : [],
    })),
  };
  const result = await layoutWithCentredOpening(engine, input, direction);
  const nodes = Object.fromEntries(result.children.map(node => [node.id, [node.x + node.width / 2, node.y + node.height / 2]]));
  const nodeSizes = Object.fromEntries(result.children.map(node => [node.id, [node.width, node.height]]));
  const routes = Object.fromEntries(result.edges.map(edge => {
    const section = edge.sections?.[0];
    if (!section) throw new Error('ELK did not route edge ' + edge.id);
    const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].map(asPoint);
    const label = edge.labels?.[0];
    const middle = points[Math.floor(points.length / 2)];
    const source = nodes[edge.sources[0]];
    const target = nodes[edge.targets[0]];
    const axis = direction === 'DOWN' ? 1 : 0;
    return [edge.id, {
      points,
      label: label ? [label.x + label.width / 2, label.y + label.height / 2] : middle,
      feedback: target[axis] < source[axis],
    }];
  }));
  return { width: result.width, height: result.height, nodes, nodeSizes, edges: routes, accent };
}

// Cytoscape's segment weights and perpendicular offsets are measured from
// the explicit endpoints. Convert ELK's absolute orthogonal bend points.
export function relationshipSegmentStyle(points, source, target) {
  const start = points[0];
  const end = points.at(-1);
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const length = Math.hypot(dx, dy);
  if (!length) return null;
  const bends = points.slice(1, -1).filter(p =>
    Math.hypot(p[0] - start[0], p[1] - start[1]) > 0.01 &&
    Math.hypot(p[0] - end[0], p[1] - end[1]) > 0.01);
  const endpoint = (p, c) => (p[0] - c[0]) + 'px ' + (p[1] - c[1]) + 'px';
  return {
    'curve-style': bends.length ? 'segments' : 'straight',
    'edge-distances': 'endpoints',
    'source-endpoint': endpoint(start, source),
    'target-endpoint': endpoint(end, target),
    ...(bends.length ? {
      'segment-weights': bends.map(p => ((p[0]-start[0])*dx + (p[1]-start[1])*dy) / (length*length)).join(' '),
      'segment-distances': bends.map(p => (-(p[0]-start[0])*dy + (p[1]-start[1])*dx) / length).join(' '),
    } : {}),
  };
}
