import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const harthUrl = new URL('../../Vault/Lore/Degel System/Harth.md', import.meta.url);
const titleComponentUrl = new URL('../src/components/CodexPageTitle.astro', import.meta.url);
const contentConfigUrl = new URL('../src/content.config.ts', import.meta.url);

test('Harth demonstrates rich Codex authoring without legacy World Anvil links', async () => {
  const harth = await readFile(harthUrl, 'utf8');

  assert.match(harth, /^pronunciation: \/hɑːθ\/$/m);
  assert.match(harth, /^titleIcon: location$/m);
  assert.match(harth, /^headerImage: harth-header\.webp$/m);
  assert.match(harth, /^image: harth\.webp$/m);
  assert.match(harth, /^imageTitle: Harth$/m);
  assert.match(harth, /^artist: shinyman$/m);
  assert.doesNotMatch(harth, /^sidebarIcon:\s+/m);
  assert.doesNotMatch(harth, /^icon:\s+/m);
  assert.match(harth, /^  replaceMeta: true$/m);
  assert.doesNotMatch(harth, /!\[\[harth\.webp\]\]/);
  assert.match(harth, /!\[\[harth-rings\.webp\]\]/);
  assert.match(harth, /^## \[Icon:event\] Orbital period$/m);
  assert.match(harth, /^## \[Icon:location\] Planetary composition$/m);
  assert.match(harth, /^- \*\*Year:\*\*/m);
  assert.doesNotMatch(harth, /\/w\/viscerium\//);
});

test('Harth Planetary Rings demonstrates the responsive text-and-image authoring pattern', async () => {
  const harth = await readFile(harthUrl, 'utf8');
  const section = harth.slice(harth.indexOf('## [Icon:spark] Planetary rings'), harth.indexOf('## [Icon:location] The Shards'));

  assert.match(section, /\[cols:7-3 gap=lg align=start\]/);
  assert.equal((section.match(/\[col(?:\]|:|\s)/g) ?? []).length, 2);
  assert.equal((section.match(/\[\/col\]/g) ?? []).length, 2);
  assert.match(section, /In addition to its twin moons, Harth boasts a wide but faint ring system/);
  assert.match(section, /!\[\[harth-rings\.webp\]\]/);
  assert.match(section, /artwork by Elias Vail/);
  assert.match(section, /\[\/cols\]/);
});

test('pronunciation metadata is accepted and rendered beside Codex titles', async () => {
  const config = await readFile(contentConfigUrl, 'utf8');
  const title = await readFile(titleComponentUrl, 'utf8');

  assert.match(config, /pronunciation: optionalString/);
  assert.match(title, /entry\.pronunciation/);
  assert.match(title, /codex-title-pronunciation/);
});

test('Harth artwork is committed to the managed Vault image store', async () => {
  for (const filename of ['harth.webp', 'harth-header.webp', 'harth-rings.webp']) {
    const asset = await readFile(new URL(`../../Vault/Assets/Images/${filename}`, import.meta.url));
    assert.ok(asset.length > 12, `${filename} should not be empty`);
    assert.equal(asset.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(asset.subarray(8, 12).toString('ascii'), 'WEBP');
  }
});

test('Harth geography uses inline glossary variables rather than continental headings', async () => {
  const article = await readFile(harthUrl, 'utf8');
  const geography = article.slice(article.indexOf('### Geography'), article.indexOf('### Radioactive elements'));
  for (const [name, id] of [["Nareth","nareth"],["Voldrith","voldrith"],["Zambora","zambora"],["Ossara","ossara"],["Seravax","seravax"]]) {
    assert.ok(geography.includes(`**[${name}](var:${id})**`));
    assert.ok(!geography.includes(`#### ${name}`));
  }
  for (const id of ['hardr', 'hart', 'heorth']) assert.ok(article.includes(`(var:${id})`));
});
