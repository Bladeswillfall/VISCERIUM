import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function fixture({ title, slug, description = '', type = 'article' }) {
  return `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
status: 'published'
slug: ${slug}
type: ${type}
---

# ${title}
`;
}

test('category pages use alphabetically grouped responsive index markup', async () => {
  const docsDir = await mkdtemp(path.join(os.tmpdir(), 'viscerium-category-index-'));

  try {
    await mkdir(path.join(docsDir, 'factions', 'subgroups'), { recursive: true });
    await writeFile(
      path.join(docsDir, 'factions', 'apple.md'),
      fixture({ title: 'Apple Company', slug: 'factions/apple', description: 'An <early> faction.' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'bastion.md'),
      fixture({ title: 'Bastion Order', slug: 'factions/bastion', type: 'faction' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'okse.md'),
      fixture({ title: 'The Okse Dominion', slug: 'factions/okse', type: 'faction' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'northern.md'),
      fixture({ title: 'A Northern Pact', slug: 'factions/northern' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'eastern.md'),
      fixture({ title: 'An Eastern League', slug: 'factions/eastern' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'third.md'),
      fixture({ title: '3rd Company', slug: 'factions/third' }),
    );
    await writeFile(
      path.join(docsDir, 'factions', 'subgroups', 'cinder.md'),
      fixture({ title: 'Cinder Cell', slug: 'factions/subgroups/cinder' }),
    );

    await execFileAsync(process.execPath, ['scripts/generate-category-pages.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, VISCERIUM_DOCS_DIR: docsDir },
    });

    const output = await readFile(path.join(docsDir, 'factions', 'index.md'), 'utf8');
    assert.match(output, /<div class="codex-alpha-index" data-index-kind="subcategories"/);
    assert.match(output, /<div class="codex-alpha-index" data-index-kind="pages"/);
    assert.match(output, /<h3 id="subcategories-s" class="codex-alpha-index__letter">S<\/h3>/);
    assert.match(output, /<span class="codex-alpha-index__meta">1 page<\/span>/);
    assert.match(output, /<span class="codex-alpha-index__meta">faction<\/span>/);
    assert.match(output, /An &lt;early&gt; faction\./);
    assert.doesNotMatch(output, /\n- \[/);

    const pages = output.slice(output.indexOf('## Pages in this category'));
    for (const letter of ['a', 'b', 'c', 'e', 'n', 'o', 'other']) {
      assert.ok(pages.includes(`id="pages-${letter}"`), `Expected ${letter.toUpperCase()} group`);
    }
    assert.doesNotMatch(pages, /id="pages-t"/);
    assert.match(pages, /id="pages-o"[\s\S]*>The Okse Dominion<\/a>/);
    assert.match(pages, /id="pages-n"[\s\S]*>A Northern Pact<\/a>/);
    assert.match(pages, /id="pages-e"[\s\S]*>An Eastern League<\/a>/);

    const positions = [
      pages.indexOf('id="pages-a"'),
      pages.indexOf('id="pages-b"'),
      pages.indexOf('id="pages-c"'),
      pages.indexOf('id="pages-e"'),
      pages.indexOf('id="pages-n"'),
      pages.indexOf('id="pages-o"'),
      pages.indexOf('id="pages-other"'),
    ];
    assert.ok(positions.every((position) => position >= 0));
    assert.deepEqual([...positions].sort((left, right) => left - right), positions);
  } finally {
    await rm(docsDir, { recursive: true, force: true });
  }
});

test('regular articles that own category-shaped routes are not extended with category navigation', async () => {
  const docsDir = await mkdtemp(path.join(os.tmpdir(), 'viscerium-article-category-route-'));

  try {
    await mkdir(path.join(docsDir, 'nations', 'okse-dominion'), { recursive: true });
    const articlePath = path.join(docsDir, 'nations', 'okse-dominion.md');
    const article = `${fixture({
      title: 'Okse Dominion',
      slug: 'nations/okse-dominion',
      description: 'A regular nation article.',
      type: 'faction',
    })}\nAuthored closing paragraph.\n`;

    await writeFile(articlePath, article);
    await writeFile(
      path.join(docsDir, 'nations', 'okse-dominion', 'valenheim.md'),
      fixture({ title: 'Valenheim', slug: 'nations/okse-dominion/valenheim', type: 'location' }),
    );

    await execFileAsync(process.execPath, ['scripts/generate-category-pages.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, VISCERIUM_DOCS_DIR: docsDir },
    });

    const output = await readFile(articlePath, 'utf8');
    assert.match(output, /Authored closing paragraph\./);
    assert.doesNotMatch(output, /## Subcategories/);
    assert.doesNotMatch(output, /## Pages in this category/);
  } finally {
    await rm(docsDir, { recursive: true, force: true });
  }
});

test('era landing pages that own category-shaped routes retain category navigation', async () => {
  const docsDir = await mkdtemp(path.join(os.tmpdir(), 'viscerium-era-category-route-'));

  try {
    await mkdir(path.join(docsDir, 'eras', 'citadel', 'events'), { recursive: true });
    const eraPath = path.join(docsDir, 'eras', 'citadel.md');
    const era = `${fixture({
      title: 'CITADEL',
      slug: 'eras/citadel',
      description: 'The first era.',
      type: 'era',
    })}\nAuthored era primer.\n`;

    await writeFile(eraPath, era);
    await writeFile(
      path.join(docsDir, 'eras', 'citadel', 'events', 'breaking.md'),
      fixture({
        title: 'The Breaking',
        slug: 'eras/citadel/events/the-breaking',
        type: 'event',
      }),
    );

    await execFileAsync(process.execPath, ['scripts/generate-category-pages.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, VISCERIUM_DOCS_DIR: docsDir },
    });

    const output = await readFile(eraPath, 'utf8');
    assert.match(output, /Authored era primer\./);
    assert.match(output, /## Subcategories/);
    assert.match(output, /## Pages in this category/);
    assert.match(output, /The Breaking/);
  } finally {
    await rm(docsDir, { recursive: true, force: true });
  }
});

test('an authored category keeps its content when category navigation is generated', async () => {
  const docsDir = await mkdtemp(path.join(os.tmpdir(), 'viscerium-authored-category-'));
  try {
    await mkdir(path.join(docsDir, 'nations'), { recursive: true });
    const categoryPath = path.join(docsDir, 'nations', 'index.md');
    await writeFile(categoryPath, fixture({ title: 'Nations', slug: 'nations', type: 'category' })
      .replace('type: category', 'type: category\nsourcePath: Nations.md') + '\nNations share a common history.\n');
    await writeFile(path.join(docsDir, 'nations', 'okse.md'), fixture({ title: 'Okse', slug: 'nations/okse', type: 'faction' }));
    await execFileAsync(process.execPath, ['scripts/generate-category-pages.mjs'], {
      cwd: process.cwd(), env: { ...process.env, VISCERIUM_DOCS_DIR: docsDir },
    });
    const output = await readFile(categoryPath, 'utf8');
    assert.match(output, /Nations share a common history\./);
    assert.match(output, /href="\/nations\/okse\/">Okse<\/a>/);
  } finally {
    await rm(docsDir, { recursive: true, force: true });
  }
});

test('Myrkildicary indexes group across origins by morphotype and Bestiary indexes retain biological folders', async () => {
  const docsDir = await mkdtemp(path.join(os.tmpdir(), 'viscerium-biological-index-'));
  try {
    for (const [slug, title, type, morphotype] of [
      ['eras/citadel/myrkildicary/mutated/anthropomorphic/upyr', 'Upyr', 'myrkild-unit', 'anthropomorphic'],
      ['eras/citadel/myrkildicary/purespawn/anthropomorphic/doppelwight', 'Doppelwight', 'myrkild-unit', 'anthropomorphic'],
      ['eras/citadel/myrkildicary/purespawn/environmental/thornlock', 'Thornlock', 'myrkild-unit', 'environmental'],
      ['myrkildicary/myrkild', 'Myrkild', 'species', ''],
      ['eras/smog/myrkildicary/mutated/anthropomorphic/other', 'SMOG example', 'myrkild-unit', 'anthropomorphic'],
      ['eras/citadel/bestiary/birds/sigdfugl', 'Sigdfugl', 'species', ''],
      ['eras/citadel/bestiary/mammals/voraegir', 'Voraegir', 'species', ''],
    ]) {
      const target = path.join(docsDir, slug + '.md');
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, fixture({ slug, title, type }).replace('type: ' + type, 'type: ' + type + '\nmorphotype: ' + JSON.stringify(morphotype)));
    }
    await execFileAsync(process.execPath, ['scripts/generate-category-pages.mjs'], {
      cwd: process.cwd(), env: { ...process.env, VISCERIUM_DOCS_DIR: docsDir },
    });
    const myrkild = await readFile(path.join(docsDir, 'eras', 'citadel', 'myrkildicary', 'index.md'), 'utf8');
    const universal = await readFile(path.join(docsDir, 'myrkildicary', 'index.md'), 'utf8');
    assert.match(universal, />Myrkild<\/a>/);
    assert.doesNotMatch(universal, /Upyr|SMOG example/);
    assert.doesNotMatch(myrkild, /SMOG example/);
    assert.match(myrkild, /## Anthropomorphic[\s\S]*Doppelwight[\s\S]*Upyr[\s\S]*## Environmental[\s\S]*Thornlock/);
    assert.doesNotMatch(myrkild, /## Bestial/);
    const bestiary = await readFile(path.join(docsDir, 'eras', 'citadel', 'bestiary', 'index.md'), 'utf8');
    assert.match(bestiary, /## Birds[\s\S]*Sigdfugl[\s\S]*## Mammals[\s\S]*Voraegir/);
  } finally {
    await rm(docsDir, { recursive: true, force: true });
  }
});
