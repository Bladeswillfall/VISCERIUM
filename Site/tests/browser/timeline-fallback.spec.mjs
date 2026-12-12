import { test, expect } from '@playwright/test';

test.describe('timeline without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1024, height: 768 } });

  test('keeps the server-rendered chronological fallback visible', async ({ page }) => {
    await page.goto('http://127.0.0.1:4321/timelines/citadel/', { waitUntil: 'domcontentloaded' });

    const fallback = page.locator('[data-vc-fallback]');
    await expect(fallback).toBeVisible();
    await expect(fallback.getByRole('heading', { name: 'Chronological list' })).toBeVisible();
    expect(await fallback.locator('li').count()).toBeGreaterThan(0);
    await expect(page.locator('[data-vc-island-mounted]')).toHaveCount(0);
  });
});

test.describe('timeline with reduced motion', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('mounts and keeps controls usable without animated transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:4321/timelines/citadel/', { waitUntil: 'networkidle' });

    const app = page.locator('.vc-timeline-app');
    await expect(page.locator('[data-vc-island-mounted]')).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);

    const listButton = app.locator('[data-vc-list]');
    const transitionDurationMs = await listButton.evaluate((element) => {
      const duration = getComputedStyle(element).transitionDuration.split(',')[0].trim();
      return Number.parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000);
    });
    expect(transitionDurationMs).toBeLessThanOrEqual(1);

    await listButton.click();
    await expect(app.locator('.vc-timeline-list')).toBeVisible();
  });
});

test('an offscreen era timeline loads as the reader approaches it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const rendererRequests = [];
  page.on('request', (request) => {
    if (/\/_astro\/renderer[.-]/.test(new URL(request.url()).pathname)) rendererRequests.push(request.url());
  });
  await page.goto('http://127.0.0.1:4321/eras/citadel/', { waitUntil: 'networkidle' });
  const shell = page.locator('[data-vc-timeline-island]');
  expect(await shell.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThan(1200);
  await expect(shell.locator('[data-vc-fallback]')).toBeAttached();
  await expect(shell.locator('[data-vc-island-mounted]')).toHaveCount(0);
  expect(rendererRequests).toEqual([]);

  await shell.evaluate((node) => node.scrollIntoView({ block: 'start' }));
  await expect(shell.locator('[data-vc-island-mounted="true"]')).toBeVisible({ timeout: 10_000 });
  await expect(shell.locator('[data-vc-fallback]')).toBeHidden();
  await shell.locator('[data-vc-list]').click();
  await expect(shell.locator('.vc-timeline-list')).toBeVisible();
});
