// Classify only web links. Same-site absolute links and non-web schemes are not external.
export function isExternalWebLink(href, site) {
  if (typeof href !== 'string') return false;
  try {
    const url = new URL(href, site);
    return ['http:', 'https:'].includes(url.protocol)
      && url.origin !== new URL(site).origin;
  } catch {
    return false;
  }
}

export function externalLinksPlugin(site) {
  return {
    name: 'codex-external-links',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        if (!isExternalWebLink(node.properties.href, site)
          || node.properties.dataExternalLink || !ctx.textContent(node).trim()) return;
        ctx.setProperty(node, 'dataExternalLink', 'true');
        ctx.appendChild(node, [
          { type: 'element', tagName: 'span', properties: { className: ['codex-external-mark'], ariaHidden: 'true' }, children: [{ type: 'text', value: '↗' }] },
          { type: 'element', tagName: 'span', properties: { className: ['codex-sr-only'] }, children: [{ type: 'text', value: ' (external website)' }] },
        ]);
        if (typeof node.properties.ariaLabel === 'string') ctx.setProperty(node, 'ariaLabel', node.properties.ariaLabel + ' (external website)');
      },
    },
  };
}
