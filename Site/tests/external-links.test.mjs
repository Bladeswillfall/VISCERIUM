import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from 'satteri';
import { isExternalWebLink, externalLinksPlugin } from '../src/lib/external-links.mjs';
const site = 'https://www.viscerium.co.uk';
test('classifies external web destinations', () => {
  for (const href of ['https://example.org/', '//example.org/x', 'https://www.viscerium.co.uk.example.org/']) assert.equal(isExternalWebLink(href, site), true);
  for (const href of ['/lore/', '../lore/', '#section', site + '/lore/', 'mailto:a@example.org', 'tel:123', 'javascript:void(0)']) assert.equal(isExternalWebLink(href, site), false);
});
test('renders an accessible marker on external links only, including formatted labels', async () => {
  const { html } = await markdownToHtml('[**Example**](https://example.org/) [Lore](/lore/) [Mail](mailto:a@example.org)', { hastPlugins: [externalLinksPlugin(site)] });
  assert.match(html, /href="https:\/\/example.org\/"/);
  assert.equal((html.match(/codex-external-mark/g) ?? []).length, 1);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /\(external website\)/);
  assert.match(html, /href="\/lore\/">Lore<\/a>/);
});
