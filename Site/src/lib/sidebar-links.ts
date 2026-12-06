export function parseSidebarWikilink(value: unknown): { target: string; fragment: string } | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^\[\[([^\]|#]+)(#[^\]|]+)?(?:\|[^\]]+)?\]\]$/);
  if (!match) return null;
  return {
    target: match[1].trim(),
    fragment: match[2] ?? '',
  };
}

type SidebarTarget = {
  route: string;
  era: unknown;
};

type SidebarDoc = {
  id: string;
  data: {
    title?: unknown;
    slug?: unknown;
    sourcePath?: unknown;
    era?: unknown;
  };
};

function sidebarLinkKey(value: unknown) {
  return String(value ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\.mdx?$/i, '')
    .replace(/^\.\//, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
}

function eraKey(value: unknown) {
  return String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function routeFromSlug(value: unknown) {
  const slug = String(value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return slug ? `/${slug}/` : undefined;
}

function buildSidebarTargetIndex(docs: Iterable<SidebarDoc>) {
  const sidebarTargetIndex = new Map<string, SidebarTarget[]>();

  function addSidebarTarget(rawKey: unknown, candidate: SidebarTarget) {
    const normalized = sidebarLinkKey(rawKey);
    if (!normalized) return;
    const candidates = sidebarTargetIndex.get(normalized) ?? [];
    if (!candidates.some((entry) => entry.route === candidate.route)) candidates.push(candidate);
    sidebarTargetIndex.set(normalized, candidates);
  }

  for (const doc of docs) {
    const slug = typeof doc.data.slug === 'string' && doc.data.slug.trim() ? doc.data.slug : doc.id;
    const route = routeFromSlug(slug);
    if (!route) continue;
    const sourcePath = typeof doc.data.sourcePath === 'string' ? doc.data.sourcePath.replace(/\\/g, '/') : '';
    const sourceNoExt = sourcePath.replace(/\.(md|mdx)$/i, '');
    const basename = sourceNoExt.split('/').pop();
    const candidate = {
      route,
      era: doc.data.era,
    };

    for (const key of [doc.data.title, doc.id, slug, sourceNoExt, basename, sourceNoExt ? `Lore/${sourceNoExt}` : undefined]) {
      if (key) addSidebarTarget(key, candidate);
    }
  }

  return sidebarTargetIndex;
}

export function createSidebarTargetResolver(docs: Iterable<SidebarDoc>, era: unknown) {
  let sidebarTargetIndex: Map<string, SidebarTarget[]> | undefined;

  return function resolveSidebarTarget(rawTarget: unknown) {
    const target = String(rawTarget ?? '').trim();
    if (!target) return undefined;
    sidebarTargetIndex ??= buildSidebarTargetIndex(docs);
    const candidates = sidebarTargetIndex.get(sidebarLinkKey(target)) ?? [];
    if (candidates.length === 0) return undefined;
    if (target.includes('/') && candidates.length === 1) return candidates[0].route;

    const currentEra = eraKey(era);
    const sameEra = candidates.filter((candidate) => eraKey(candidate.era) === currentEra);
    if (sameEra.length === 1) return sameEra[0].route;
    return candidates.length === 1 ? candidates[0].route : undefined;
  };
}
