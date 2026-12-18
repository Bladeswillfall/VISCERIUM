import { test, expect } from '@playwright/test';

const phone = { width: 390, height: 844 };
const phoneLandscape = { width: 844, height: 390 };

async function openAtSize(page, path, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(`http://127.0.0.1:4321${path}`, { waitUntil: 'networkidle' });
}

async function openMobile(page, path) {
  await openAtSize(page, path, phone);
}

test('mobile Atlas prioritises the map and uses native exploration controls', async ({ page }) => {
  await openMobile(page, '/maps/errack-citadel/');

  const atlas = page.locator('[data-atlas]');
  const canvas = atlas.locator('[data-atlas-canvas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(canvas).toBeVisible();

  const frameBox = await atlas.locator('.atlas__frame').boundingBox();
  expect(frameBox?.y ?? 999).toBeLessThan(260);
  await expect(atlas.locator('.atlas__toolbar')).toBeHidden();
  await expect(atlas.locator('.atlas__surface-controls')).toBeVisible();
  await expect(atlas.locator('.leaflet-control-layers')).toBeVisible();
  await expect(atlas.locator('.atlas__empty-note')).toHaveCount(0);
  await expect(atlas.getByRole('button', { name: 'Okse Dominion', exact: true })).toHaveCount(1);

  await atlas.getByRole('button', { name: 'Search map' }).click();
  const mobileSearch = page.locator('#atlas-errack-citadel-mobile-search');
  await expect(mobileSearch).toBeVisible();
  await mobileSearch.getByRole('searchbox', { name: 'Search map' }).fill('unpublished place');
  await expect(mobileSearch.locator('.atlas-search__empty')).toHaveText('No matching markers.');
  await mobileSearch.getByRole('button', { name: 'Close search' }).click();

  await atlas.getByRole('button', { name: 'Enter focus mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-exploration-focus', '');
  await expect(page.locator('.codex-header')).toBeHidden();
  const focusedBox = await canvas.boundingBox();
  expect(focusedBox?.height ?? 0).toBeGreaterThan(780);
  await atlas.getByRole('button', { name: 'Exit focus mode' }).click();
});

test('landscape phone keeps Atlas inspection compact while preserving the map workspace', async ({ page }) => {
  await openAtSize(page, '/maps/errack-citadel/', phoneLandscape);

  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(atlas.locator('[data-atlas-canvas]')).toBeVisible();
  await expect(atlas.locator('.atlas__toolbar')).toBeVisible();

  await expect(atlas.locator('.leaflet-control-layers')).toBeVisible();
  await expect(atlas.locator('.atlas__empty-note')).toHaveCount(0);
  await expect(atlas.getByRole('button', { name: 'Okse Dominion', exact: true })).toHaveCount(1);

  const search = atlas.locator('.atlas__toolbar').getByRole('searchbox', { name: 'Find a place' });
  await search.fill('unpublished place');
  await expect(atlas.locator('.atlas__toolbar .atlas-search__empty')).toHaveText('No matching markers.');
});

test('mobile Relationships renders published structured relationships', async ({ page }) => {
  await openMobile(page, '/relationships/');

  const explorer = page.locator('[data-relationship-explorer]');
  await expect(explorer.locator('[data-relationship-canvas]')).toBeVisible();
  await expect(explorer.locator('[data-relationship-list]')).toBeVisible();
  await expect(explorer.locator('[data-relationship-list] a').first()).toBeVisible();
  await expect(explorer.locator('[data-relationship-canvas]')).not.toHaveAttribute('role', 'application');
  await expect(explorer.locator('.relationship-explorer__empty')).toHaveCount(0);
  await expect(explorer.getByRole('button', { name: 'Search relationships' })).toBeVisible();
  await expect(explorer).toHaveAttribute('data-relationship-ready', 'true');
  await expect.poll(() => explorer.evaluate((root) => {
    const canvas = root.querySelector('[data-relationship-canvas]').getBoundingClientRect();
    const controls = root.querySelector('.relationship-explorer__mobile-controls').getBoundingClientRect();
    return controls.top >= canvas.top && controls.bottom <= canvas.bottom;
  })).toBe(true);
  await expect(page.locator('.pagination-links')).toHaveCount(0);
});

test('mobile Relationships keeps native links visible and keyboard reachable in focus mode', async ({ page }) => {
  await openMobile(page, '/relationships/');
  const explorer = page.locator('[data-relationship-explorer]');
  await expect(explorer).toHaveAttribute('data-relationship-ready', 'true');
  await explorer.getByRole('button', { name: 'Enter focus mode', exact: true }).click();
  await expect(page.locator('.ion-codex-footer')).toBeHidden();
  await expect(page.locator('#scroll-to-top-button')).toBeHidden();
  const links = explorer.locator('[data-relationship-list] a');
  await expect(links.first()).toBeInViewport({ ratio: 1 });
  await page.setViewportSize(phoneLandscape);
  await expect(links.first()).toBeInViewport({ ratio: 1 });
  const graphBox = await explorer.locator('[data-relationship-canvas]').boundingBox();
  expect(graphBox?.height ?? 0).toBeGreaterThanOrEqual(phoneLandscape.height * .4);
  await links.last().focus();
  await expect(links.last()).toBeFocused();
  await expect(links.last()).toBeInViewport({ ratio: 1 });
  expect(await links.last().evaluate((link) => {
    const box = link.getBoundingClientRect();
    return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === link;
  })).toBe(true);
  const href = await links.last().getAttribute('href');
  await page.keyboard.press('Enter');
  await page.waitForURL((url) => url.pathname === new URL(href, 'http://127.0.0.1:4321').pathname);
});


test('mobile Relationships reserves its graph row while the renderer loads', async ({ page }) => {
  await page.setViewportSize(phone);
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route('**/_astro/RelationshipGraph.astro*', async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('http://127.0.0.1:4321/relationships/', { waitUntil: 'commit' });
    const explorer = page.locator('[data-relationship-explorer]');
    const list = explorer.locator('[data-relationship-list]');
    const shortcut = explorer.getByRole('link', { name: 'Show relationship list', exact: true });
    await expect(shortcut).toBeVisible();
    await expect(list.getByRole('link').first()).toBeVisible();
    const offset = () => list.evaluate((element) =>
      element.getBoundingClientRect().top - element.parentElement.getBoundingClientRect().top);
    const before = await offset();
    expect(before).toBeGreaterThan(400);
    await shortcut.click();
    await expect(page).toHaveURL(/#relationship-list$/);
    release();
    await expect(explorer).toHaveAttribute('data-relationship-ready', 'true');
    await expect(shortcut).toBeHidden();
    expect(Math.abs(await offset() - before)).toBeLessThanOrEqual(2);
  } finally {
    release();
  }
});

test('mobile Relationships starts with native links when JavaScript is disabled', async ({ browser }) => {
  const context = await browser.newContext({ viewport: phone, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4321/relationships/');
    const explorer = page.locator('[data-relationship-explorer]');
    await expect(explorer.locator('[data-relationship-canvas]')).toBeHidden();
    await expect(explorer.locator('[data-relationship-list] a').first()).toBeInViewport();
  } finally {
    await context.close();
  }
});
