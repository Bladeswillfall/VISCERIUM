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
  expect(fontRequests.some(url => url.pathname.includes('/fonts/cinzel/'))).toBe(true);
  expect(fontRequests.some(url => /\/fonts\/(eaglelake|fondamento|imfellenglish|jimnightshade)\//.test(url.pathname))).toBe(false);
  await expect(page.locator('link[href="/fonts/artifact.css"]')).toHaveCount(0);

  await page.goto(`${base}/myrkildicary/myrkild/`);
  await expect(page.locator('.cx-artifact[data-preset="citadel-note"]')).toHaveAttribute('data-artifact-installed', 'true');
  await page.evaluate(async () => {
    await document.fonts.load('400 16px "Eagle Lake"');
    await document.fonts.ready;
  });
  expect(fontRequests.some(url => url.pathname.includes('/fonts/eaglelake/'))).toBe(true);
  expect(fontRequests.every(url => url.origin === base)).toBe(true);
  expect(remoteFonts).toEqual([]);
});
