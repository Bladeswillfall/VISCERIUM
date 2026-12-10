import { slugToRoute } from './codex-paths.mjs';
import { normalisePageSlug } from './page-kind.mjs';
import { pageEra } from './era-context.mjs';

const published = (page) => page.data.status === 'published' && !page.data.draft;
const route = (page) => slugToRoute(normalisePageSlug(page.data.slug ?? page.id) || 'index');
const branding = new Set(['/assets/images/viscerium-banner.webp', '/assets/images/era-placeholder-sigil.webp', '/assets/images/elias-vail-signature.svg']);

function erasFor(page) {
  const era = page.data.era;
  return Array.isArray(era) ? era : [pageEra(page.data, page.id)].filter(Boolean);
}

function usesAsset(page, asset) {
  return [page.data.image, page.data.headerImage].includes(asset)
    || String(page.body ?? '').includes(asset);
}

function imageCategory(asset, title) {
  if (asset.startsWith('/assets/maps/')) return 'Maps';
  if (/\bflag\b/i.test(title) || /-flag\./i.test(asset)) return 'Flags';
  return 'Artwork';
}

/** @returns {{ title: string, href: string, asset: string, alt: string, creator: string, category: string, eras: string[], width: number, height: number, src: string, srcset: string, sensitive: boolean, warnings: string[] }[]} */
export function archiveArtwork(pages, variants) {
  const publicPages = pages.filter(published);
  const lore = publicPages.filter(page => page.data.type !== 'image');
  const seen = new Set();
  return publicPages.flatMap(page => {
    const data = page.data;
    const asset = data.asset;
    if (data.type !== 'image' || !asset || branding.has(asset) || seen.has(asset)) return [];
    if (!route(page).startsWith('/attribution/')) return [];
    const variant = variants[asset];
    // The responsive manifest contains only copied public assets.
    if (!variant?.original?.width || !variant.original.height) return [];
    seen.add(asset);
    const related = lore.filter(entry => usesAsset(entry, asset));
    const eras = [...new Set([...erasFor(page), ...related.flatMap(erasFor)])];
    return [{
      title: data.title, href: route(page), asset,
      alt: data.alt || '', creator: data.artist || data.credit || 'Not recorded',
      category: imageCategory(asset, data.title), eras,
      width: variant.original.width, height: variant.original.height,
      src: variant.webp[0]?.url ?? asset,
      srcset: variant.webp.map(({ url, width }) => url + ' ' + width + 'w').join(', '),
      sensitive: data.sensitiveMedia === true,
      warnings: data.contentWarnings ?? [],
    }];
  }).sort((a, b) => a.title.localeCompare(b.title, 'en'));
}

function decodeAttribute(value) {
  const entities = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>' };
  return value.replace(/&(?:amp|quot|lt|gt|#39);/g, entity => entities[entity]);
}

// Read the existing rendered artifact shortcode markers, not the document prose.
/** @returns {{ title: string, date: string, article: string, href: string, eras: string[] }[]} */
export function archiveArtifacts(pages) {
  return pages.filter(published).flatMap(page =>
    Array.from(String(page.body ?? '').matchAll(/<section\s+class(?:Name)?="cx-artifact"\s+([^>]+)>/g), match => {
      const attributes = match[1];
      const title = attributes.match(/\bdata-title="([^"]*)"/)?.[1];
      const date = attributes.match(/\bdata-date="([^"]*)"/)?.[1];
      return {
        title: title ? decodeAttribute(title) : page.data.title,
        date: date ? decodeAttribute(date) : '',
        article: page.data.title, href: route(page), eras: erasFor(page),
      };
    })
  );
}

// Greedy, order-preserving justified rows. Keep the final incomplete row at
// the target height instead of enlarging a lone portrait to the full width.
export function mosaicWidths(ratios, width, target, gap) {
  const result = [];
  let row = [];
  let total = 0;
  const height = (sum, count) => (width - gap * (count - 1) - 0.5) / sum;
  function finish(incomplete = false) {
    if (!row.length) return;
    const fitted = height(total, row.length);
    const h = incomplete ? Math.min(target, fitted) : fitted;
    result.push(...row.map(ratio => ratio * h));
    row = [];
    total = 0;
  }
  for (const ratio of ratios) {
    row.push(ratio);
    total += ratio;
    if (height(total, row.length) <= target) finish();
  }
  finish(true);
  return result;
}
