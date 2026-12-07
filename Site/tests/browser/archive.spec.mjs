import { test, expect } from '@playwright/test';

test('archive adapts to viewport and filters without cropping artwork', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/archive/');
  const images = page.locator('[data-archive-mosaic] img');
  await expect(images.first()).toBeVisible();
  await page.locator('[data-filter="category"]').selectOption('Flags');
  const tiles = page.locator('[data-archive-item]:visible');
  await expect(tiles.first()).toHaveAttribute('data-category', 'Flags');
  expect(await tiles.evaluateAll(nodes => nodes.every(node => node.getAttribute('data-category') === 'Flags'))).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const image = page.locator('[data-archive-item]:visible img').first();
  await expect.poll(() => image.evaluate(node => {
    const box = node.getBoundingClientRect();
    return Math.abs(box.width / box.height - Number(node.getAttribute('width')) / Number(node.getAttribute('height'))) < .03;
  })).toBe(true);
  await expect(page.locator('[data-archive-item]:visible a').first()).toHaveAttribute('href', /^\/attribution\//);
});
