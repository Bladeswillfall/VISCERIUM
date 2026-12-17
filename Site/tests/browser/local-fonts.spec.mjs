import { test, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4321';

test('the Codex and CITADEL artefacts use local fonts without contacting Google Fonts', async ({ page }) => {
  const remoteFonts = [];
  page.on('request', request => {
    const host = new URL(request.url()).hostname;
    if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com') remoteFonts.push(request.url());
  });
  await page.goto(base);
  expect(await page.evaluate(async () => (await document.fonts.load('400 16px Cinzel')).length)).toBeGreaterThan(0);
  await page.goto(`${base}/myrkildicary/myrkild/`);
  await expect(page.locator('.cx-artifact[data-preset="citadel-note"]')).toHaveAttribute('data-artifact-installed', 'true');
  await expect(page.locator('#viscerium-artifact-fonts')).toHaveAttribute('href', '/fonts/artifact.css');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(async () => (await document.fonts.load('400 16px "Eagle Lake"')).length)).toBeGreaterThan(0);
  expect(remoteFonts).toEqual([]);
});
