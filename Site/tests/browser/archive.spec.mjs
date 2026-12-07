import { test, expect } from '@playwright/test';

test('archive adapts to viewport and filters without cropping artwork', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('http://127.0.0.1:4321/archive/');
  const images = page.locator('[data-archive-mosaic] img');
  await expect(images.first()).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/codex-sidebar-collapsed/);
  const mosaic = page.locator('[data-archive-mosaic]');
  await expect.poll(() => mosaic.evaluate(node => {
    const { left, right, width } = node.getBoundingClientRect();
    return width >= innerWidth * .85 && left >= 0 && right <= innerWidth
      && Math.abs(left - (innerWidth - right)) <= 24;
  })).toBe(true);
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

test('artwork links remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4321/archive/');
    const link = page.locator('[data-archive-mosaic] a[href^="/attribution/"]').first();
    await expect(link).toBeVisible();
    await expect(page.locator('[data-archive-filters]')).toBeHidden();
    await link.click();
    await expect(page).toHaveURL(/\/attribution\//);
  } finally {
    await context.close();
  }
});
