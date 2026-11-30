import { sidebarFallbackLabel, sidebarGroupDefinition } from '../config/sidebar-taxonomy.mjs';

export const INDEX_TREE_ROOT = 'tree:root';

function branchTitle(segments) {
  const context = segments.length === 1 ? 'root'
    : segments[0] === 'eras' && segments.length === 2 ? 'eras'
    : segments[0] === 'eras' && segments.length === 3 ? 'era' : 'default';
  const segment = segments.at(-1);
  return sidebarGroupDefinition(segment, context)?.label ?? sidebarFallbackLabel(segment);
}

// Follow published routes and the sidebar's inferred sections for era articles.
export function buildIndexTree(pages, sections = new Map()) {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const nodes = new Map([[INDEX_TREE_ROOT, { id: INDEX_TREE_ROOT, title: 'VISCERIUM', kind: 'branch' }]]);
  const edges = [];

  function add(route) {
    if (nodes.has(route)) return;
    const segments = route.split('/').filter(Boolean);
    const page = byId.get(route);
    const section = sections.get(route);
    const parentSegments = segments.slice(0, -1);
    if (segments[0] === 'eras' && segments.length === 3 && section && section !== segments[2]) {
      parentSegments.push(section);
    }
    const parent = parentSegments.length ? '/' + parentSegments.join('/') + '/' : INDEX_TREE_ROOT;
    add(parent);
    nodes.set(route, page
      ? { id: route, title: page.title, kind: 'page', href: page.href }
      : { id: route, title: branchTitle(segments), kind: 'branch' });
    edges.push({ source: parent, target: route, kind: 'branch' });
  }

  for (const page of pages) add(page.id);
  return { nodes: [...nodes.values()], edges };
}

export function visibleIndexTree(tree, expanded) {
  const visible = new Set([INDEX_TREE_ROOT]);
  const children = Map.groupBy(tree.edges, (edge) => edge.source);
  for (const id of visible) {
    if (!expanded.has(id)) continue;
    for (const edge of children.get(id) ?? []) visible.add(edge.target);
  }
  return {
    nodes: tree.nodes.filter((node) => visible.has(node.id)),
    edges: tree.edges.filter((edge) => visible.has(edge.source) && visible.has(edge.target)),
  };
}
