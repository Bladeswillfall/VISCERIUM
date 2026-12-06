import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createSidebarTargetResolver, parseSidebarWikilink } from '../src/lib/sidebar-links.ts';
import { resolveFrontmatterReference } from '../src/lib/frontmatter-reference.mjs';
import { sidebarMigrationCandidates, slugFromSourcePath } from '../scripts/migrate-sidebar-wikilinks.mjs'

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationScript = path.join(siteRoot, 'scripts/migrate-sidebar-wikilinks.mjs');
const sidebarComponent = path.join(siteRoot, 'src/components/CodexPageSidebar.astro');

test('checked-in Lore sidebars have no remaining resolvable migration work', () => {
  assert.deepEqual(sidebarMigrationCandidates, []);
});

test('sidebar wikilinks preserve heading fragments', () => {
  assert.deepEqual(
    parseSidebarWikilink('[[Calendar/Okse#solmanuthur-16|Solmanuthur 16]]'),
    { target: 'Calendar/Okse', fragment: '#solmanuthur-16' },
  );
  assert.deepEqual(
    parseSidebarWikilink('[[Calendar/Okse#solmanuthur-16]]'),
    { target: 'Calendar/Okse', fragment: '#solmanuthur-16' },
  );
  assert.deepEqual(
    parseSidebarWikilink('[[Okse Dominion]]'),
    { target: 'Okse Dominion', fragment: '' },
  );
  assert.equal(parseSidebarWikilink('/calendar/okse/'), null);
});

test('sidebar migration uses the public source-slug rules', () => {
  assert.equal(
    slugFromSourcePath('Eras/CITADEL/Nations/Okse Dominion/Okse Dominion.md'),
    'eras/citadel/nations/okse-dominion',
  )
})

test('the public sidebar resolves authored Obsidian wikilinks through the docs collection', async () => {
  const source = await fs.readFile(sidebarComponent, 'utf8');

  assert.match(source, /getCollection\('docs'\)/);
  assert.match(source, /createSidebarTargetResolver\(docs, entry\.era\)/);
  assert.match(source, /resolveFrontmatterReference\(value/);
  assert.match(source, /resolveWikilink:\s*resolveSidebarTarget/);
});

test('the migration strips serializer delimiters without truncating later frontmatter', async () => {
  const source = await fs.readFile(migrationScript, 'utf8');

  assert.match(source, /const bodyEnd = serialized\.lastIndexOf\('\\n---'\)/);
  assert.match(source, /serialized\.slice\(4, bodyEnd\)\.trimEnd\(\)/);
  assert.doesNotMatch(source, /replace\(\/\\n---\\n\?\$\//);
});

const sidebarDocs = [
  { id: 'eras/citadel/okse', data: { title: 'Okse', era: 'CITADEL', sourcePath: 'Eras/CITADEL/Okse.md' } },
  { id: 'eras/smog/okse', data: { title: 'Okse', era: 'SMOG', sourcePath: 'Eras/SMOG/Okse.md' } },
  { id: 'calendar/okse', data: { title: 'Okse calendar', slug: 'calendar/okse', era: 'Universal', sourcePath: 'Calendar/Okse calendar.md' } },
];

test('sidebar targets preserve era scope, qualified paths, ambiguity, and fragments', () => {
  const citadel = createSidebarTargetResolver(sidebarDocs, 'CITADEL');
  const unscoped = createSidebarTargetResolver(sidebarDocs, undefined);
  assert.equal(citadel('Okse'), '/eras/citadel/okse/');
  assert.equal(citadel('Lore/Eras/SMOG/Okse.md'), '/eras/smog/okse/');
  assert.equal(unscoped('Okse'), undefined);
  assert.equal(unscoped('Okse calendar'), '/calendar/okse/');
  assert.equal(citadel('Missing'), undefined);
  assert.equal(resolveFrontmatterReference('[[Okse#history|History]]', { resolveWikilink: citadel }), '/eras/citadel/okse/#history');
  assert.equal(createSidebarTargetResolver([
    ...sidebarDocs,
    { id: 'eras/citadel/other-okse', data: { title: 'Okse', era: 'CITADEL' } },
  ], 'CITADEL')('Okse'), undefined);
});

test('sidebar links index docs only when a wikilink needs resolution, once per page', () => {
  let scans = 0;
  const docs = {
    *[Symbol.iterator]() {
      scans += 1;
      yield* sidebarDocs;
    },
  };
  const resolveWikilink = createSidebarTargetResolver(docs, 'CITADEL');
  assert.equal(resolveFrontmatterReference('/calendar/okse/', { resolveWikilink }), '/calendar/okse/');
  assert.equal(resolveFrontmatterReference('https://example.com/', { resolveWikilink }), 'https://example.com/');
  assert.equal(scans, 0);
  assert.equal(resolveFrontmatterReference('[[Okse]]', { resolveWikilink }), '/eras/citadel/okse/');
  assert.equal(resolveFrontmatterReference('[[Okse calendar]]', { resolveWikilink }), '/calendar/okse/');
  assert.equal(scans, 1);
});
