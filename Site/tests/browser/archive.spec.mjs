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

test('archive reserves image space during loading and removes the skeleton on success or failure', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/**', async route => {
    if (route.request().resourceType() !== 'image') return route.continue();
    const url = route.request().url();
    if (/ASTU-flag/i.test(url)) {
      await held;
      return route.continue();
    }
    if (/bailey-pittman-fieldwear/i.test(url)) return route.abort();
    return route.continue();
  });
  try {
    await page.goto('http://127.0.0.1:4321/archive/', { waitUntil: 'domcontentloaded' });
    const image = page.locator('[data-archive-mosaic] img').first();
    await expect(image).toHaveAttribute('data-archive-image', 'pending');
    const before = await image.boundingBox();
    expect(before.height).toBeGreaterThan(0);
    expect(await image.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    release();
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await expect(image).toHaveAttribute('data-archive-image', 'loaded');
    expect(await image.evaluate(node => getComputedStyle(node).animationName)).not.toBe('none');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(image).toHaveCSS('animation-name', 'none');
    await expect(image).toHaveCSS('opacity', '1');
    const after = await image.boundingBox();
    expect(after.width).toBeCloseTo(before.width, 0);
    expect(after.height).toBeCloseTo(before.height, 0);
    const failed = page.locator('[data-archive-mosaic] img').nth(1);
    await expect.poll(() => failed.evaluate(node => node.complete && node.naturalWidth === 0)).toBe(true);
    await expect(failed).not.toHaveAttribute('data-archive-image', 'pending');
    await expect(page.locator('[data-archive-mosaic] a').nth(1)).toBeVisible();
  } finally {
    release();
  }
});

test('archive reveals another batch and filters across the entire collection', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/archive/');
  const tiles = page.locator('[data-archive-mosaic] [data-archive-item]');
  const visible = page.locator('[data-archive-mosaic] [data-archive-item]:visible');
  const more = page.locator('[data-archive-more]');
  const total = await tiles.count();
  expect(total).toBeGreaterThan(24);
  await expect(visible).toHaveCount(24);
  await more.click();
  await expect(visible).toHaveCount(Math.min(total, 48));
  await expect(tiles.nth(24).locator('a')).toBeFocused();
  await page.locator('[data-filter="category"]').selectOption('Flags');
  const flags = page.locator('[data-archive-mosaic] [data-category="Flags"]');
  await expect(visible).toHaveCount(Math.min(await flags.count(), 24));
});

test('hover leaves a short artwork trail without moving the mosaic', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://127.0.0.1:4321/archive/');
  const images = page.locator('[data-archive-mosaic] img');
  const first = images.nth(0);
  const second = images.nth(1);
  await expect.poll(() => first.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  await expect.poll(() => second.evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
  const scale = image => image.evaluate(node => node.getBoundingClientRect().width / parseFloat(getComputedStyle(node).width));
  const tile = page.locator('[data-archive-mosaic] [data-archive-item]').first();
  const before = await tile.boundingBox();
  const wrappers = page.locator('[data-archive-mosaic] .archive-image');
  const hint = image => image.evaluate(node => getComputedStyle(node.parentElement).willChange);
  const activeHints = () => wrappers.evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).willChange === 'transform').length);
  await expect.poll(activeHints).toBe(0);
  const firstLink = tile.locator('a');
  const secondLink = page.locator('[data-archive-mosaic] [data-archive-item]').nth(1).locator('a');
  await firstLink.hover();
  await expect.poll(() => scale(first)).toBeGreaterThan(1.019);
  await expect.poll(() => hint(first)).toBe('auto');
  const linkBox = await firstLink.boundingBox();
  const imageBox = await first.boundingBox();
  // The enlarged image must not extend the link's pointer-sensitive area.
  await page.mouse.move(linkBox.x - 1, imageBox.y + imageBox.height / 2);
  expect(await firstLink.evaluate(link => link.matches(':hover'))).toBe(false);
  await secondLink.hover();
  await expect.poll(async () => (await scale(first)) > 1.005 && (await scale(second)) > 1.005 && (await hint(first)) === 'transform',
    { intervals: [20, 30, 50] }).toBe(true);
  await expect.poll(async () => Math.abs(await scale(first) - 1)).toBeLessThan(.001);
  await expect.poll(() => scale(second)).toBeGreaterThan(1.015);
  await expect.poll(activeHints).toBe(0);
  expect(await tile.boundingBox()).toEqual(before);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => Math.abs(await scale(second) - 1)).toBeLessThan(.001);
  await expect.poll(activeHints).toBe(0);
});
