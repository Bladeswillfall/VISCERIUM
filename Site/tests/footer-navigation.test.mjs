import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const footerUrl = new URL('../src/components/CodexFooterRail.astro', import.meta.url);
const catalogueUrl = new URL('../src/content/i18n/en-GB.json', import.meta.url);

test('footer uses the agreed navigation groups and keeps the production statement separate', async () => {
  const footer = await fs.readFile(footerUrl, 'utf8');

  for (const key of [
    'viscerium.footer.resources',
    'viscerium.footer.whoWeAre',
    'viscerium.footer.getInvolved',
    'viscerium.footer.feeds',
    'viscerium.footer.legal',
  ]) {
    assert.match(footer, new RegExp(key.replaceAll('.', '\\.')));
  }

  for (const href of [
    '/start-here/',
    '/calendar/',
    '/index/',
    '/about/',
    '/contact/',
    '/support/',
    '/rss.xml',
    '/atom.xml',
    '/privacy/',
    '/accessibility/',
    '/copyright/',
  ]) {
    assert.match(footer, new RegExp(`href=["{]${href.replaceAll('/', '\\/').replaceAll('.', '\\.')}["}]`));
  }

  assert.match(footer, /siteConfig\.githubRepoUrl\s*&&/);
  assert.match(footer, /href=\{siteConfig\.githubRepoUrl\}/);
  assert.doesNotMatch(footer, /https:\/\/github\.com\/Bladeswillfall\/VISCERIUM/);
  assert.match(footer, /<a href="\/start-here\/">\{t\('viscerium\.footer\.startHere'\)\}<\/a>/);
  assert.doesNotMatch(footer, /footer-wayfinder__primary/);
  assert.match(footer, /\.footer-wayfinder__links a\s*\{[^}]*font-weight:\s*400;/s);
  assert.match(footer, /class="footer-policy"/);
  assert.match(footer, /href="\/policies\/content-production\/"/);
});

test('footer navigation copy lives in the i18n catalogue', async () => {
  const catalogue = JSON.parse(await fs.readFile(catalogueUrl, 'utf8'));

  assert.equal(catalogue['viscerium.footer.resources'], 'Resources');
  assert.equal(catalogue['viscerium.footer.whoWeAre'], 'Who we are');
  assert.equal(catalogue['viscerium.footer.getInvolved'], 'Get involved');
  assert.equal(catalogue['viscerium.footer.feeds'], 'Feeds');
  assert.equal(catalogue['viscerium.footer.legal'], 'Legal');
  assert.equal(catalogue['viscerium.footer.aboutUs'], 'About us');
  assert.equal(catalogue['viscerium.footer.supportUs'], 'Support us');
  assert.equal(catalogue['viscerium.footer.copyrightPermissions'], 'Copyright & permissions');
});
