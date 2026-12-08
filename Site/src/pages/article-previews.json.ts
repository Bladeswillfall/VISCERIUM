import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { discoveryCategory, isRelatedReadingArticle } from '../lib/discovery.mjs';
import { pageEra } from '../lib/era-context.mjs';
import { normalisePageSlug } from '../lib/page-kind.mjs';
import { slugToRoute } from '../lib/codex-paths.mjs';
import { resolveFrontmatterReference } from '../lib/frontmatter-reference.mjs';

export const prerender = true;

export const GET: APIRoute = async () => {
  const entries = (await getCollection('docs')).filter(isRelatedReadingArticle)
    .map((page) => [
      slugToRoute(normalisePageSlug(page.data.slug ?? page.id)),
      {
        title: page.data.title,
        description: page.data.description ?? '',
        era: pageEra(page.data, page.id),
        category: discoveryCategory(page.data, page.id),
        image: resolveFrontmatterReference(page.data.image ?? page.data.headerImage, { kind: 'asset' }),
        imageAlt: page.data.decorativeImage ? '' : [page.data.alt ?? `${page.data.title} image`, page.data.imageText].filter(Boolean).join('; '),
      },
    ]);
  return new Response(JSON.stringify(Object.fromEntries(entries)), {
    headers: { 'Content-Type': 'application/json' },
  });
};
