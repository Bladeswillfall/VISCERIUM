// Only marked, deliberately restricted Mermaid flowcharts are rendered by the Codex.
const header = /^flowchart TD\r?\n%% codex-relationship-tree[ \t]*\r?\n/;
const fences = /^(`{3,}|~{3,})([^\r\n]*)\r?\n([\s\S]*?)^\1[ \t]*\r?$/gm;
const nodeLine = /^([A-Za-z]\w*)\["([^"\r\n]+)"\]$/;
const linkLine = /^%% codex-link ([A-Za-z]\w*) \[\[([^\]|#]+)\]\]$/;
const edgeLine = /^([A-Za-z]\w*)\s*-->\|([^|\r\n]+)\|\s*([A-Za-z]\w*)$/;

// Optional layout comments are ignored by Mermaid in Obsidian. They contain
// geometry only; the node titles and edge meanings still come from the graph.
function point(value) {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
}

function inside(pointValue, layout) {
  return point(pointValue) && pointValue[0] >= 0 && pointValue[0] <= layout.width
    && pointValue[1] >= 0 && pointValue[1] <= layout.height;
}

function validateLayout(layout, nodes, edges) {
  if (!layout || !Number.isFinite(layout.width) || !Number.isFinite(layout.height)
    || layout.width <= 0 || layout.height <= 0 || !layout.nodes || !layout.edges
    || !Array.isArray(layout.accent)) throw new Error('Invalid relationship tree layout');
  for (const id of nodes.keys()) {
    if (!inside(layout.nodes[id], layout)) throw new Error('Missing or invalid layout position: ' + id);
  }
  for (const id of layout.accent) {
    if (!nodes.has(id)) throw new Error('Unknown accent node: ' + id);
  }
  for (const edge of edges) {
    const key = edge.source + '-' + edge.target;
    const route = layout.edges[key];
    if (!route || !inside(route.label, layout) || !Array.isArray(route.points)
      || route.points.length < 2 || !route.points.every(value => inside(value, layout))) {
      throw new Error('Missing or invalid layout route: ' + key);
    }
    if (route.points.some((p, i, points) => i > 0 && p[0] !== points[i-1][0] && p[1] !== points[i-1][1])) {
      throw new Error('Non-orthogonal layout route: ' + key);
    }
  }
  return layout;
}

function validateTreeReferences(nodes, edges, links, accent) {
  if (!nodes.size || !edges.length) throw new Error('Relationship tree requires nodes and edges');
  for (const edge of edges) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
      throw new Error('Unknown relationship tree endpoint: ' + edge.source + ' -> ' + edge.target);
    }
  }
  for (const [id, article] of links) {
    if (!nodes.has(id)) throw new Error('Unknown relationship tree link node: ' + id);
    nodes.get(id).article = article;
  }
  if (accent?.some(id => !nodes.has(id))) throw new Error('Unknown relationship tree accent node');
}

export function parseRelationshipTree(body) {
  if (!header.test(body)) throw new Error('Invalid relationship tree header');
  const nodes = new Map();
  const links = new Map();
  const edges = [];
  let layout;
  let accent;
  for (const raw of body.replace(header, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('%% codex-layout ')) {
      if (layout !== undefined) throw new Error('Duplicate relationship tree layout');
      layout = JSON.parse(line.slice('%% codex-layout '.length));
      continue;
    }
    if (line.startsWith('%% codex-accent ')) {
      if (accent !== undefined) throw new Error('Duplicate relationship tree accent');
      accent = line.slice('%% codex-accent '.length).trim().split(/\s+/);
      continue;
    }
    const link = line.match(linkLine);
    if (link) {
      if (links.has(link[1])) throw new Error('Duplicate relationship tree link: ' + link[1]);
      links.set(link[1], link[2].trim());
      continue;
    }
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
  validateTreeReferences(nodes, edges, links, accent);
  return { nodes: [...nodes.values()], edges, ...(accent ? { accent } : {}), ...(layout !== undefined ? { layout: validateLayout(layout, nodes, edges) } : {}) };
}

export function hasRelationshipTree(markdown) {
  return [...String(markdown).matchAll(fences)].some(([, , language, body]) =>
    language.trim() === 'mermaid' && header.test(body));
}

export function transformRelationshipTrees(markdown, resolveArticle = () => null) {
  let used = false;
  const content = String(markdown).replace(fences, (block, _fence, language, body) => {
    if (language.trim() !== 'mermaid' || !header.test(body)) return block;
    if (used) throw new Error('Only one embedded relationship tree is supported per article');
    used = true;
    const graph = parseRelationshipTree(body);
    graph.nodes = graph.nodes.map(({ article, ...node }) => {
      if (!article) return node;
      const page = resolveArticle(article);
      if (!page) throw new Error('Unresolved relationship tree article: ' + article);
      return { ...node, page };
    });
    const json = JSON.stringify(graph).replace(/</g, '\\u003c');
    return '<RelationshipGraph graph={' + json + '} embedded />';
  });
  return { content, used };
}
