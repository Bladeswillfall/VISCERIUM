import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveArtwork, archiveArtifacts, mosaicWidths } from '../src/lib/archive.mjs';

test('wide images receive proportionally wider tiles without changing order', () => {
  const widths = mosaicWidths([2.5, 1, .8, 6.5], 800, 220, 8);
  assert.equal(widths.length, 4);
  assert.ok(Math.abs(widths[0] / widths[1] - 2.5) < .001);
  assert.ok(widths[3] > 799 && widths[3] <= 800);
});

test('a panorama fills the remaining space in an unfinished row', () => {
  const [map, panorama] = mosaicWidths([2, 4.4, 2, 2], 1300, 220, 8);
  assert.ok(Math.abs(map / 2 - panorama / 4.4) < .01);
  assert.ok(map + panorama + 8 >= 1299);
  assert.ok(map + panorama + 8 <= 1300);
});

test('a lone portrait does not stretch to a full desktop row', () => {
  assert.deepEqual(mosaicWidths([.8], 900, 220, 8), [176]);
});

test('published attribution records use public variants only and retain sensitive metadata', () => {
  const asset = '/assets/images/flag.webp';
  const page = { id: 'attribution/images/flag-webp', data: { title: 'Flag', type: 'image', status: 'published', asset, sensitiveMedia: true, contentWarnings: ['gore'] } };
  const variant = { original: { width: 1600, height: 650 }, webp: [{ width: 480, url: '/assets/images/variants/flag-480.webp' }] };
  const draft = { ...page, data: { ...page.data, draft: true } };
  assert.deepEqual(archiveArtwork([draft, page], {}), []);
  const result = archiveArtwork([draft, page, page], { [asset]: variant });
  assert.equal(result.length, 1);
  assert.equal(result[0].href, '/attribution/images/flag-webp/');
  assert.equal(result[0].category, 'Flags');
  assert.equal(result[0].sensitive, true);
  assert.deepEqual(result[0].warnings, ['gore']);
});

test('artifact index links to published source articles and decodes titles', () => {
  const page = { id: 'lore/example', data: { title: 'Example', status: 'published', era: 'CITADEL' }, body: '<section class="cx-artifact" data-preset="citadel-note" data-title="A &amp; B" data-date="24ce">' };
  assert.deepEqual(archiveArtifacts([page, { ...page, data: { ...page.data, draft: true } }]), [
    { title: 'A & B', date: '24ce', article: 'Example', href: '/lore/example/', eras: ['CITADEL'] },
  ]);
});
