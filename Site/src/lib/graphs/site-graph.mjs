import {
  extractInternalRoutes,
  normaliseInternalRoute,
  slugToRoute,
} from '../codex-paths.mjs';
import { countReadableWords, isReadingTimeArticle } from '../reading-time.ts';
import { buildIndexTree } from '../index-tree.mjs';
import { eraFromPath, normaliseEra } from '../era-context.mjs';
import { inferEraSidebarSection } from '../../config/sidebar-taxonomy.mjs';

function routeForEntry(entry) {
  const slug = entry.data?.slug || String(entry.id).replace(/\.(md|mdx)$/i, '').replace(/\/index$/i, '') || 'index';
  return slugToRoute(slug);
}

function generatedRoute(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;
  return normaliseInternalRoute(raw.startsWith('/') ? raw : `/${raw}`);
}

// Run before generated category navigation is appended to the authored body.
export function hasAuthoredIndexContent(content) {
  const body = String(content ?? '')
    .replace(/<!--[^]*?-->/g, ' ')
    .replace(/^\s*#{1,6}\s+.*$/gm, '')
    .replace(/^\s*(?:[-*+]\s+)?\[[^\]]+\]\([^)]*\)\s*$/gm, '');
  return /<EraPrimer\b/.test(body) || countReadableWords(body) > 0;
}

function isIndexEntry(entry) {
  const data = entry.data ?? {};
  if (data.status !== 'published' || data.draft) return false;
  const route = routeForEntry(entry);
  if (/^\/(?:attribution|entities|images|maps|calendar|timelines|meta-content|statements|policies|releases|start-here|support|contact|community)(?:\/|$)/i.test(route)
      || route.includes('/tags/')) return false;
  const type = String(data.type ?? '').toLowerCase();
  if (type === 'category' || type === 'era') return data.indexContent === true;
  return isReadingTimeArticle(data, entry.id);
}

function indexEras(data, route) {
  const values = Array.isArray(data.era) ? data.era : [data.era];
  const eras = [...new Set(values.map(normaliseEra).filter(Boolean))];
  const pathEra = eraFromPath(route);
  return eras.length ? eras : pathEra ? [pathEra] : [];
}

export function buildSiteGraph(entries) {
  const pages = entries
    .filter(isIndexEntry)
    .map((entry) => ({
      entry,
      id: routeForEntry(entry),
      title: String(entry.data?.title || entry.id),
      tags: [...new Set((entry.data?.tags ?? []).map(String).filter(Boolean))],
    }))
    .sort((left, right) => left.title.localeCompare(right.title));
  const pageIds = new Set(pages.map((page) => page.id));
  const edges = new Map();

  const addEdge = (source, target) => {
    if (source === target || !pageIds.has(source) || !pageIds.has(target)) return;
    edges.set(`${source}\u001f${target}`, { source, target, kind: 'link' });
  };

  for (const page of pages) {
    const content = page.entry.body ?? page.entry.rendered?.html ?? '';
    // Synced notes use the reference index made before category/tag navigation.
    const authoredTargets = page.entry.data?.sourcePath
      ? (page.entry.data.references ?? []).map((reference) => reference.href)
      : extractInternalRoutes(content);
    for (const target of authoredTargets) addEdge(page.id, normaliseInternalRoute(target));
    for (const target of page.entry.data?.links ?? []) {
      const route = generatedRoute(target);
      if (route) addEdge(page.id, route);
    }
    for (const reference of page.entry.data?.referencedIn ?? []) {
      const route = generatedRoute(reference.href);
      if (route) addEdge(route, page.id);
    }
  }

  const nodes = pages.map(({ entry, id, title, tags }) => {
    const eras = indexEras(entry.data ?? {}, id);
    return {
      id, title, href: id, tags, kind: 'page',
      ...(entry.data?.type ? { type: entry.data.type } : {}),
      ...(entry.data?.description ? { description: entry.data.description } : {}),
      ...(eras.length ? { eras } : {}),
    };
  });
  const sections = new Map(pages.map(({ id, entry }) => [id, inferEraSidebarSection(entry.data)?.key]));
  return { nodes, edges: [...edges.values()], tree: buildIndexTree(nodes, sections) };
}
