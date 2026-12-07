import test from 'node:test';
import assert from 'node:assert/strict';
import { isExternalWebLink, rehypeExternalLinks } from '../src/lib/external-links.mjs';

const site = 'https://www.viscerium.co.uk';
test('identifies external web destinations without changing internal or non-web links', () => {
  for (const href of ['https://example.org/', '//example.org/x', 'https://www.viscerium.co.uk.example.org/']) assert.equal(isExternalWebLink(href, site), true);
  for (const href of ['/lore/', '../lore/', '#section', site + '/lore/', 'mailto:a@example.org', 'tel:123', 'javascript:void(0)']) assert.equal(isExternalWebLink(href, site), false);
});

test('marks external text links once, preserves their href and adds an accessible destination description', () => {
  const link = { type: 'element', tagName: 'a', properties: { href: 'https://example.org/' }, children: [{ type: 'text', value: 'Example' }] };
  const transform = rehypeExternalLinks({ site });
  transform({ children: [link] });
  transform({ children: [link] });
  assert.equal(link.properties.href, 'https://example.org/');
  assert.equal(link.children.length, 3);
  assert.equal(link.children[1].properties.ariaHidden, 'true');
  assert.equal(link.children[2].children[0].value, ' (external website)');
});
