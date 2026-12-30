import { test, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4321';
const artifactUrl = `${base}/myrkildicary/kildhornd/`;

async function expectLoadedFont(page, family) {
  // The artefact stylesheet is added asynchronously. Wait for actual use
  // without forcing a download or racing the stylesheet with fonts.load().
  await expect.poll(() => page.evaluate(name => [...document.fonts].some(face =>
    face.family.replace(/['"]/g, '') === name && face.status === 'loaded'), family)).toBe(true);
}

test('Codex and CITADEL use same-origin fonts and ordinary pages do not load artefact fonts', async ({ page }) => {
  const fontRequests = [];
  const remoteFonts = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (request.resourceType() === 'font') fontRequests.push(url);
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') remoteFonts.push(url.href);
  });

  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/cinzel/'))).toBe(true);
  await expect(page.locator('link[href="/fonts/artifact.css"]')).toHaveCount(0);

  await page.goto(`${base}/degel-system/harth/`);
  await page.evaluate(() => document.fonts.ready);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/sourceserif4/'))).toBe(true);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/atkinson-hyperlegible-next/'))).toBe(true);
  expect(fontRequests.some(url => /\/fonts\/versioned\/(eaglelake|fondamento|imfellenglish|jimnightshade|ibmplexsans)\//.test(url.pathname))).toBe(false);
  await expect(page.locator('link[href="/fonts/artifact.css"]')).toHaveCount(0);

  const ordinaryFontBytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.endsWith('.woff2'))
    .reduce((total, entry) => total + entry.transferSize, 0));
  console.log(`Ordinary article font transfer after homepage: ${ordinaryFontBytes} bytes`);

  await page.goto(artifactUrl);
  await expect(page.locator('.cx-artifact[data-preset="citadel-note"]')).toHaveAttribute('data-artifact-installed', 'true');
  await expectLoadedFont(page, 'Eagle Lake');
  await page.evaluate(() => document.fonts.ready);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/eaglelake/'))).toBe(true);
  expect(fontRequests.every(url => url.origin === base)).toBe(true);
  expect(fontRequests.every(url => url.pathname.endsWith('.woff2'))).toBe(true);
  expect(remoteFonts).toEqual([]);
});

test('an ENTROPY artefact loads local IBM Plex Sans without a CITADEL note', async ({ page }) => {
  // The published sample is CITADEL. Change its preset before the loader runs.
  await page.route(artifactUrl, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('data-preset="citadel-note"', 'data-preset="entropy-diagnostic"');
    await route.fulfill({ response, body });
  });
  const fonts = [];
  page.on('request', request => {
    if (request.resourceType() === 'font') fonts.push(new URL(request.url()));
  });
  await page.goto(artifactUrl);
  await expect(page.locator('.cx-artifact[data-preset="entropy-diagnostic"]')).toHaveAttribute('data-artifact-installed', 'true');
  await expectLoadedFont(page, 'IBM Plex Sans');
  expect(fonts.some(url => url.pathname.startsWith('/fonts/versioned/ibmplexsans/'))).toBe(true);
  expect(fonts.every(url => url.origin === base)).toBe(true);
});
