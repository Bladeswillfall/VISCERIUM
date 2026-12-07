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

export function rehypeExternalLinks({ site }) {
  return (tree) => {
    function visit(node) {
      if (node.type === 'element' && node.tagName === 'a'
        && isExternalWebLink(node.properties?.href, site)
        && !node.properties.dataExternalLink
        && node.children?.some((child) => child.type === 'text' && child.value.trim())) {
        node.properties.dataExternalLink = 'true';
        // Keep the destination and existing accessible name intact.
        node.children.push(
          { type: 'element', tagName: 'span', properties: { className: ['codex-external-mark'], ariaHidden: 'true' }, children: [{ type: 'text', value: '↗' }] },
          { type: 'element', tagName: 'span', properties: { className: ['codex-sr-only'] }, children: [{ type: 'text', value: ' (external website)' }] },
        );
        if (typeof node.properties.ariaLabel === 'string') node.properties.ariaLabel += ' (external website)';
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(tree);
  };
}
