import { test, expect } from '@playwright/test';

test('the Codex uses local fonts without contacting Google Fonts', async ({ page }) => {
  const remoteFonts = [];
  page.on('request', request => {
    const host = new URL(request.url()).hostname;
    if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com') remoteFonts.push(request.url());
  });
  await page.goto('http://127.0.0.1:4321/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(async () => (await document.fonts.load('400 16px Cinzel')).length);
  expect(loaded).toBeGreaterThan(0);
  expect(remoteFonts).toEqual([]);
});
