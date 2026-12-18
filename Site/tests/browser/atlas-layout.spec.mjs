import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 900 } });

for (const era of ['smog', 'nearsight']) {
  test(`${era.toUpperCase()} Atlas reports its real empty marker state`, async ({ page }) => {
    await page.goto(`http://127.0.0.1:4321/maps/errack-${era}/`, { waitUntil: 'domcontentloaded' });

    const atlas = page.locator('[data-atlas]');
    await expect(atlas).toHaveAttribute('data-atlas-ready', 'true', { timeout: 10_000 });
    const title = era === 'citadel' ? 'Errack — CITADEL' : `Errack: ${era.toUpperCase()}`;
    await expect(atlas.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(atlas.locator('.atlas__empty-note')).toContainText('no positioned markers have been published yet');
    await expect(atlas.locator('.atlas__marker-index')).toContainText('No markers have been placed on this map yet.');

    const search = atlas.locator('.atlas__toolbar').getByRole('searchbox', { name: 'Find a place' });
    await search.fill('unpublished place');
    await expect(atlas.locator('.atlas__toolbar .atlas-search__empty')).toHaveText('No matching markers.');
  });
}

test('map routes remove the empty Starlight masthead wrapper', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/maps/errack-citadel/', { waitUntil: 'domcontentloaded' });

  const panels = page.locator('.codex-exploration-page main > .content-panel');
  expect(await panels.count()).toBeGreaterThan(1);
  await expect(panels.first()).toBeHidden();
  await expect(panels.last()).toBeVisible();
});

test('Atlas cards use a flush, readable and consistently aligned composition', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/maps/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);

  const grid = page.locator('.atlas-index .codex-map-grid');
  await expect(grid).toHaveClass(/not-content/);

  const cards = grid.locator(':scope > .codex-map-card');
  expect(await cards.count()).toBe(3);

  const layouts = await cards.evaluateAll((elements) => elements.map((card) => {
    const image = card.querySelector(':scope > .codex-map-card__image-link > img');
    const body = card.querySelector('.codex-map-card__body');
    const title = body?.querySelector(':scope > h2');
    const description = body?.querySelector(':scope > p:not(.atlas-index__meta)');
    const meta = body?.querySelector(':scope > .atlas-index__meta');
    if (!image || !body || !title || !description || !meta) return null;

    const cardStyle = getComputedStyle(card);
    const imageStyle = getComputedStyle(image);
    const bodyStyle = getComputedStyle(body);
    const metaStyle = getComputedStyle(meta);
    const cardRect = card.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    const descriptionRect = description.getBoundingClientRect();

    return {
      cardTop: cardRect.top,
      cardMarginTop: Number.parseFloat(cardStyle.marginTop),
      borderRadius: Number.parseFloat(cardStyle.borderTopLeftRadius),
      imageHeight: imageRect.height,
      imageMaxHeight: Number.parseFloat(imageStyle.maxHeight),
      imageMarginTop: Number.parseFloat(imageStyle.marginTop),
      imageMarginBottom: Number.parseFloat(imageStyle.marginBottom),
      imageObjectFit: imageStyle.objectFit,
      bodyMarginTop: Number.parseFloat(bodyStyle.marginTop),
      titleBottom: titleRect.bottom,
      descriptionTop: descriptionRect.top,
      gap: descriptionRect.top - titleRect.bottom,
      metaFontSize: Number.parseFloat(metaStyle.fontSize),
    };
  }).filter(Boolean));

  expect(layouts).toHaveLength(3);

  for (const layout of layouts) {
    expect(layout.cardMarginTop).toBe(0);
    expect(layout.borderRadius).toBeGreaterThanOrEqual(9.5);
    expect(layout.imageHeight).toBeLessThanOrEqual(240.5);
    expect(layout.imageMaxHeight).toBeLessThanOrEqual(240.5);
    expect(layout.imageMarginTop).toBe(0);
    expect(layout.imageMarginBottom).toBe(0);
    expect(layout.imageObjectFit).toBe('cover');
    expect(layout.bodyMarginTop).toBe(0);
    expect(layout.titleBottom).toBeLessThanOrEqual(layout.descriptionTop);
    expect(layout.gap).toBeGreaterThanOrEqual(14);
    expect(layout.metaFontSize).toBeGreaterThanOrEqual(10.5);
  }
});

test('CITADEL Atlas publishes the Valenheim pin and interactive Okse Dominion region', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://127.0.0.1:4321/maps/errack-citadel/', { waitUntil: 'domcontentloaded' });
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(atlas.locator('.atlas__empty-note')).toHaveCount(0);
  await expect(atlas.locator('.leaflet-marker-icon[title="Valenheim"]')).toHaveCount(1);
  // Freeze entry motion at its initial frame. Details must be readable even
  // when an animation never advances (e.g. a throttled or paused browser).
  await page.addStyleTag({ content: `
    .atlas .leaflet-tooltip > *,
    .atlas .leaflet-popup-content > *,
    .atlas [data-atlas-inspector-content] > * {
      animation-play-state: paused !important;
    }
  ` });
  const assertReadableAtEntry = async (content) => {
    await expect(content).toBeVisible();
    await expect(content).toHaveCSS('opacity', '1');
    await expect(content).toHaveCSS('animation-play-state', 'paused');
    await expect(content).toHaveCSS('animation-name', 'atlas-detail-enter');
  };
  const region = atlas.getByRole('button', { name: 'Okse Dominion', exact: true });
  await expect(region).toHaveAttribute('fill-opacity', '0');
  // Find a hit-testable interior point rather than assuming the bounding-box centre
  // lies inside an irregular authored polygon.
  const point = await region.evaluate((path) => {
    const box = path.getBBox();
    const matrix = path.getScreenCTM();
    for (let y = 1; y < 20; y++) {
      for (let x = 1; x < 20; x++) {
        const p = new DOMPoint(box.x + box.width * x / 20, box.y + box.height * y / 20);
        if (!path.isPointInFill(p)) continue;
        const screen = p.matrixTransform(matrix);
        if (document.elementFromPoint(screen.x, screen.y) === path) return { x: screen.x, y: screen.y };
      }
    }
    return null;
  });
  expect(point).not.toBeNull();
  await page.mouse.move(point.x, point.y);
  await expect(region).toHaveAttribute('fill-opacity', '0.15');
  await expect(atlas.locator('.atlas-region-preview')).toHaveText('Okse Dominion');
  await assertReadableAtEntry(atlas.locator('.atlas-region-preview'));
  await expect(atlas.locator('.atlas-region-tooltip')).toBeVisible();
  await expect(atlas.locator('.atlas-region-hit')).toHaveAttribute('stroke-width', '12');
  await expect(atlas.locator('.atlas-region-hit')).toHaveAttribute('stroke-opacity', '0');
  const pin = atlas.locator('.leaflet-marker-icon[title="Valenheim"]');
  expect((await pin.boundingBox())?.width).toBeGreaterThanOrEqual(34);
  await page.mouse.click(point.x, point.y);
  const popup = atlas.locator('.leaflet-popup');
  await expect(popup.getByRole('heading', { name: 'Okse Dominion' })).toBeVisible();
  await assertReadableAtEntry(popup.locator('.atlas-popup'));
  await expect(popup.locator('.atlas-popup p:not(.atlas-popup__meta)')).not.toBeEmpty();
  await expect(popup.getByRole('link', { name: 'Open article' })).toHaveAttribute('href', /okse-dominion\/$/);
  await popup.locator('.leaflet-popup-close-button').click();
  await region.focus();
  await page.keyboard.press('Enter');
  const inspector = atlas.getByRole('dialog', { name: /location details/i });
  await expect(inspector.getByRole('heading', { name: 'Okse Dominion' })).toBeVisible();
  await assertReadableAtEntry(inspector.locator('.atlas-popup'));
  await expect(inspector.getByRole('link', { name: 'Open article' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(inspector).toBeHidden();
});

test('cartographic overlay is opt-in, persists, and respects the Borders layer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:4321/maps/errack-citadel/');
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(atlas).toHaveAttribute('data-atlas-era', 'citadel');
  const toggle = atlas.getByRole('button', { name: 'Cartographic overlay' });
  const pin = atlas.locator('.leaflet-marker-icon[title="Valenheim"]');
  const core = pin.locator('.atlas-marker__core');
  const region = atlas.locator('path.atlas-region');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(core).toHaveCSS('opacity', '0');
  await expect(region).toHaveAttribute('fill-opacity', '0');
  await pin.hover();
  await expect(core).toHaveCSS('opacity', '1');
  await toggle.hover();
  await expect(core).toHaveCSS('opacity', '0');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(core).toHaveCSS('opacity', '1');
  await expect(core.locator('svg path')).toHaveCount(1);
  await expect(region).toHaveAttribute('fill-opacity', '0.15');
  await page.reload();
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(core).toHaveCSS('opacity', '1');
  const borders = atlas.locator('.leaflet-control-layers').getByRole('checkbox', { name: 'Borders', exact: true });
  await borders.uncheck();
  await expect(region).toHaveCount(0);
  await toggle.click();
  await toggle.click();
  await expect(region).toHaveCount(0);
  await borders.check();
  await expect(region).toHaveAttribute('fill-opacity', '0.15');
  await toggle.click();
  await expect(region).toHaveAttribute('fill-opacity', '0');
  await expect(core).toHaveCSS('opacity', '0');
});
