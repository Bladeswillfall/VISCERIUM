import { test, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4321';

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
  expect(fontRequests.some(url => /\/fonts\/versioned\/(eaglelake|fondamento|imfellenglish|jimnightshade|ibmplexsans)\//.test(url.pathname))).toBe(false);
  await expect(page.locator('link[href="/fonts/artifact.css"]')).toHaveCount(0);

  await page.goto(`${base}/degel-system/errack/`);
  await page.evaluate(() => document.fonts.ready);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/sourceserif4/'))).toBe(true);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/atkinson-hyperlegible-next/'))).toBe(true);
  await expect(page.locator('link[href="/fonts/artifact.css"]')).toHaveCount(0);

  const ordinaryFontBytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.endsWith('.woff2'))
    .reduce((total, entry) => total + entry.transferSize, 0));
  console.log(`Ordinary article font transfer after homepage: ${ordinaryFontBytes} bytes`);

  await page.goto(`${base}/myrkildicary/myrkild/`);
  await expect(page.locator('.cx-artifact[data-preset="citadel-note"]')).toHaveAttribute('data-artifact-installed', 'true');
  expect(await page.evaluate(async () => (await document.fonts.load('400 16px "Eagle Lake"')).length)).toBeGreaterThan(0);
  await page.evaluate(() => document.fonts.ready);
  expect(fontRequests.some(url => url.pathname.includes('/fonts/versioned/eaglelake/'))).toBe(true);
  expect(fontRequests.every(url => url.origin === base)).toBe(true);
  expect(fontRequests.every(url => url.pathname.endsWith('.woff2'))).toBe(true);
  expect(remoteFonts).toEqual([]);
});
