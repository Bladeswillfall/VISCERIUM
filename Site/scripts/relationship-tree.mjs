// Only marked, deliberately restricted Mermaid flowcharts are rendered by the Codex.
const header = /^flowchart TD\r?\n%% codex-relationship-tree[ \t]*\r?\n/;
const fences = /^(`{3,}|~{3,})([^\r\n]*)\r?\n([\s\S]*?)^\1[ \t]*\r?$/gm;
const nodeLine = /^([A-Za-z]\w*)\["([^"\r\n]+)"\]$/;
const edgeLine = /^([A-Za-z]\w*)\s*-->\|([^|\r\n]+)\|\s*([A-Za-z]\w*)$/;

export function parseRelationshipTree(body) {
  if (!header.test(body)) throw new Error('Invalid relationship tree header');
  const nodes = new Map();
  const edges = [];
  for (const raw of body.replace(header, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const node = line.match(nodeLine);
    if (node) {
      if (nodes.has(node[1])) throw new Error('Duplicate relationship tree node: ' + node[1]);
      nodes.set(node[1], { id: node[1], title: node[2] });
      continue;
    }
    const edge = line.match(edgeLine);
    if (!edge) throw new Error('Unsupported relationship tree line: ' + line);
    edges.push({ source: edge[1], target: edge[3], label: edge[2].trim(), directed: true });
  }
  if (!nodes.size || !edges.length) throw new Error('Relationship tree requires nodes and edges');
  for (const edge of edges) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
      throw new Error('Unknown relationship tree endpoint: ' + edge.source + ' -> ' + edge.target);
    }
  }
  return { nodes: [...nodes.values()], edges };
}

export function hasRelationshipTree(markdown) {
  return [...String(markdown).matchAll(fences)].some(([, , language, body]) =>
    language.trim() === 'mermaid' && header.test(body));
}

export function transformRelationshipTrees(markdown) {
  let used = false;
  const content = String(markdown).replace(fences, (block, _fence, language, body) => {
    if (language.trim() !== 'mermaid' || !header.test(body)) return block;
    if (used) throw new Error('Only one embedded relationship tree is supported per article');
    used = true;
    const graph = parseRelationshipTree(body);
    const json = JSON.stringify(graph).replace(/</g, '\\u003c');
    return '<RelationshipGraph graph={' + json + '} embedded />';
  });
  return { content, used };
}
