import filterXSS from 'xss';

const proseTags = 'article section div span p h1 h2 h3 h4 h5 h6 blockquote ul ol li dl dt dd table caption thead tbody tfoot tr th td figure figcaption details summary pre code kbd samp strong b em i u s del ins mark small sub sup abbr cite q hr br wbr'.split(' ');
const whiteList = Object.fromEntries(proseTags.map((tag) => [tag, []]));
Object.assign(whiteList, {
  a: ['href', 'title'],
  img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
  th: ['scope', 'colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
  ol: ['start'],
});

function storytellerBoundary(source, kind) {
  const marker = source.querySelector('[data-codex-storyteller-boundary="' + kind + '"]');
  if (marker) return marker;
  const walker = source.ownerDocument.createTreeWalker(source, NodeFilter.SHOW_COMMENT);
  while (walker.nextNode()) {
    if (walker.currentNode.nodeValue.trim() === 'viscerium:storyteller:' + kind) return walker.currentNode;
  }
  return null;
}

function removeStoryteller(source) {
  const start = storytellerBoundary(source, 'start');
  const end = storytellerBoundary(source, 'end');
  if (!start && !end) return;
  if (!start || !end || start.parentNode !== end.parentNode ||
      !(start.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    throw new Error('Cannot separate storyteller content');
  }
  const range = source.ownerDocument.createRange();
  range.setStartBefore(start);
  range.setEndAfter(end);
  range.deleteContents();
}

function resolveUrl(value, base, sameOrigin = false) {
  try {
    const url = new URL(value, base);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (sameOrigin && url.origin !== new URL(base).origin) return null;
    return url.href;
  } catch {
    return null;
  }
}

function resolveResources(source, url) {
  for (const link of source.querySelectorAll('a[href]')) {
    const href = resolveUrl(link.getAttribute('href'), url);
    if (href) link.setAttribute('href', href);
    else link.removeAttribute('href');
  }
  for (const image of source.querySelectorAll('img')) {
    const src = image.getAttribute('src');
    const resolved = src && resolveUrl(src, url, true);
    if (!resolved) image.remove();
    else {
      image.setAttribute('src', resolved);
      image.setAttribute('loading', 'lazy');
    }
  }
}

export function extractArticlePreview(doc, html, url) {
  // A template is inert: parsing the destination must not load its scripts or media.
  const template = doc.createElement('template');
  template.innerHTML = html;
  const source = template.content.querySelector('.codex-editorial-article');
  if (!source) throw new Error('Article content unavailable');
  removeStoryteller(source);
  const eraStyle = source.closest('[data-era-style]')?.getAttribute('data-era-style');
  const header = template.content.querySelector('.codex-header-figure');
  const reference = template.content.querySelector('.codex-sidebar-card');
  reference?.querySelectorAll('.codex-sidebar-kicker, .codex-sidebar-body > h2, .codex-sidebar-description').forEach((node) => node.remove());
  // The page can show the same artwork in its header and reference card.
  // Keep the reference caption and credit, but do not repeat the artwork.
  const headerImage = header?.querySelector('img');
  const sidebarImage = reference?.querySelector('.codex-sidebar-artwork img');
  if (headerImage && sidebarImage &&
      resolveUrl(headerImage.getAttribute('src'), url, true) === resolveUrl(sidebarImage.getAttribute('src'), url, true)) {
    (sidebarImage.closest('a') ?? sidebarImage).remove();
  }
  const sanitise = (node) => {
    if (!node) return '';
    node.querySelectorAll('script, style, template, iframe, object, embed, form, button, svg, audio, video, [hidden], [aria-hidden="true"], .sl-anchor-link').forEach((child) => child.remove());
    resolveResources(node, url);
    return filterXSS(node.innerHTML, { whiteList, stripIgnoreTag: true });
  };
  return {
    eraStyle: ['e1', 'e2', 'e3', 'e4'].includes(eraStyle) ? eraStyle : '',
    html: sanitise(source),
    headerHtml: sanitise(header),
    referenceHtml: sanitise(reference),
  };
}
