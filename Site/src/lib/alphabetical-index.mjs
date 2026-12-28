import { escapeHtml, slugToRoute } from './codex-paths.mjs';
import { normaliseEra } from './era-context.mjs';

const leadingArticlePattern = /^(?:the|an|a)\s+/i;

function sortableTitle(value) {
  const title = String(value ?? '').trim();
  const withoutArticle = title.replace(leadingArticlePattern, '').trim();
  return withoutArticle || title;
}

function compareIndexTitles(left, right) {
  const leftTitle = sortableTitle(left.title);
  const rightTitle = sortableTitle(right.title);
  const primary = leftTitle.localeCompare(rightTitle, 'en', { sensitivity: 'base' });
  if (primary !== 0) return primary;
  return String(left.title ?? '').localeCompare(String(right.title ?? ''), 'en', { sensitivity: 'base' });
}

function alphaKey(value) {
  const normalized = sortableTitle(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  const match = normalized.match(/[a-z0-9]/i);
  if (!match || /\d/.test(match[0])) return '#';
  return match[0].toUpperCase();
}

function alphaId(value) {
  return value === '#' ? 'other' : value.toLowerCase();
}

function groupedAlphabetically(items) {
  return [...Map.groupBy(items, (item) => alphaKey(item.title))]
    .sort(([left], [right]) => {
      if (left === '#') return 1;
      if (right === '#') return -1;
      return left.localeCompare(right, 'en', { sensitivity: 'base' });
    })
    .map(([letter, groupItems]) => ({
      letter,
      items: groupItems.sort(compareIndexTitles),
    }));
}

export function renderIndexEraMarkers(eras = []) {
  const values = [...new Set(eras.map(normaliseEra).filter(Boolean))];
  return (values.length ? values : ['General']).map((era) =>
    `<span class="index-era-marker" data-era="${era.toLowerCase()}" aria-hidden="true" title="${era === 'General' ? 'General lore' : era}"></span>`
  ).join('');
}

export function renderAlphabeticalIndex(items, { idPrefix, kind, renderMeta, renderDescription, showEraMarkers = false }) {
  const groups = groupedAlphabetically(items);
  if (groups.length === 0) return '';

  const lines = [
    `<div class="codex-alpha-index" data-index-kind="${escapeHtml(kind)}" aria-label="Alphabetical ${escapeHtml(kind)} index">`,
  ];

  for (const group of groups) {
    const headingId = `${idPrefix}-${alphaId(group.letter)}`;
    lines.push(
      `<section class="codex-alpha-index__group" aria-labelledby="${headingId}">`,
      `<h3 id="${headingId}" class="codex-alpha-index__letter">${escapeHtml(group.letter)}</h3>`,
      '<ul class="codex-alpha-index__items">',
    );

    for (const item of group.items) {
      const meta = renderMeta?.(item);
      const description = renderDescription?.(item);
      const markers = showEraMarkers ? renderIndexEraMarkers(item.eras) : '';
      const eraDescription = showEraMarkers
        ? ` aria-description="${escapeHtml(item.eras?.join(', ') || 'General lore')}"`
        : '';
      const title = showEraMarkers ? `<span>${escapeHtml(item.title)}</span>` : escapeHtml(item.title);
      lines.push(
        '<li class="codex-alpha-index__item">',
        `<div class="codex-alpha-index__line"><a class="codex-alpha-index__link" href="${escapeHtml(slugToRoute(item.slug))}"${eraDescription}>${markers}${title}</a>${meta ? `<span class="codex-alpha-index__meta">${escapeHtml(meta)}</span>` : ''}</div>`,
        description ? `<p class="codex-alpha-index__description">${escapeHtml(description)}</p>` : '',
        '</li>',
      );
    }

    lines.push('</ul>', '</section>');
  }

  lines.push('</div>');
  return lines.filter(Boolean).join('\n');
}

