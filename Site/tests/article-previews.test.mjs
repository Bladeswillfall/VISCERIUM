import test from 'node:test';
import assert from 'node:assert/strict';
import { previewRoute } from '../src/lib/ui/article-previews.mjs';

test('resolves article destinations without previewing external or current pages', () => {
  const current = 'https://www.viscerium.co.uk/the-wyrd/muld/';
  assert.equal(previewRoute('../resonance/#variants', current), '/the-wyrd/resonance/');
  assert.equal(previewRoute('/the-wyrd/resonance?x=1', current), '/the-wyrd/resonance/');
  for (const href of ['#section', current, '//example.org/article/', 'mailto:test@example.org', '']) assert.equal(previewRoute(href, current), null);
});
