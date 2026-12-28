import { inferEraSidebarSection, sidebarFallbackLabel, sidebarGroupDefinition } from '../config/sidebar-taxonomy.mjs';
import { normaliseInternalRoute, slugToRoute } from './codex-paths.mjs';
import { pageEra, normaliseEra } from './era-context.mjs';
import { classifyCodexPage, normalisePageSlug } from './page-kind.mjs';

// Use the existing sidebar taxonomy and actual route folders; no new author metadata.
export function discoveryCategory(data = {}, id = '') {
  const parts = String(id).split('/').filter(Boolean);
  if (parts[0] === 'eras') {
    const section = parts.length > 3 ? sidebarGroupDefinition(parts[2], 'era') : inferEraSidebarSection(data);
    return section?.label ?? (parts.length > 3 ? sidebarFallbackLabel(parts[2]) : null);
  }
  return parts.length > 1
    ? sidebarGroupDefinition(parts[0], 'root')?.label ?? sidebarFallbackLabel(parts[0])
    : null;
}

function referenceRoutes(data) {
  return new Set([...(data.references ?? []), ...(data.referencedIn ?? [])]
    .map((entry) => normaliseInternalRoute(entry.href)).filter(Boolean));
}

function tagSet(data) {
  return new Set((data.tags ?? []).map((tag) => String(tag).trim().toLowerCase()).filter(Boolean));
}

function overlap(left, right) {
  return [...left].filter((value) => right.has(value)).length;
}

function routeFor(page) {
  return slugToRoute(normalisePageSlug(page.data.slug ?? page.id) || 'index');
}

export function isRelatedReadingArticle(page) {
  const data = page.data;
  return data.status === 'published' && !data.draft && data.searchable !== false
    && data.pagefind !== false && !data.stub && data.type !== 'image'
    && !/^\/(?:policies|statements|support|contact|releases|attribution|meta-content|entities|images|maps|calendar|timelines|community)(?:\/|$)/i.test(routeFor(page))
    && !routeFor(page).includes('/tags/')
    && classifyCodexPage(data, page.id).isStandardArticle;
}

export function relatedReading(source, pages, limit = 4) {
  if (!isRelatedReadingArticle(source)) return [];
  const data = source.data;
  const sourceRoute = routeFor(source);
  const sourceEra = pageEra(data, source.id);
  const sourceCategory = discoveryCategory(data, source.id);
  const links = referenceRoutes(data);
  const tags = tagSet(data);
  return pages.filter(isRelatedReadingArticle).flatMap((page) => {
    const href = routeFor(page);
    if (href === sourceRoute || links.has(href)) return [];
    if (data.entity_id && data.entity_id === page.data.entity_id) return [];
    const era = pageEra(page.data, page.id);
    // Recommendations must not silently jump into another historical era.
    if (era && era !== 'Universal' && era !== sourceEra) return [];
    const sharedLinks = overlap(links, referenceRoutes(page.data));
    const sharedTags = overlap(tags, tagSet(page.data));
    const sameCategory = sourceCategory && sourceCategory === discoveryCategory(page.data, page.id);
    const sameEra = Boolean(sourceEra && normaliseEra(era) === sourceEra);
    if (!sharedLinks && !sharedTags && !(sameCategory && sameEra)) return [];
    const score = sharedLinks * 8 + sharedTags * 3 + (sameCategory ? 2 : 0) + (sameEra ? 1 : 0);
    return [{ title: page.data.title, href, era, score }];
  }).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'en') || a.href.localeCompare(b.href))
    .slice(0, limit);
}
