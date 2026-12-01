import { test, expect } from '@playwright/test';

test('canonical Atlas streams WebP LOD tiles without downloading the full map raster', async ({ page }) => {
  const fullMapRequests = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/assets/maps/Errack-CITADEL.webp')) fullMapRequests.push(request.url());
  });

  const tileResponsePromise = page.waitForResponse((response) => (
    /\/assets\/map-tiles\/errack-citadel\/\d+\/\d+\/\d+\.webp$/.test(response.url())
  ));

  await page.goto('http://127.0.0.1:4321/maps/errack-citadel/', { waitUntil: 'domcontentloaded' });

  const tileResponse = await tileResponsePromise;
  expect(tileResponse.ok()).toBe(true);
  expect(tileResponse.headers()['content-type']).toMatch(/^image\/webp\b/i);

  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true', { timeout: 10_000 });
  await expect(atlas).toHaveAttribute('data-atlas-raster', 'tiles');

  const tile = atlas.locator('.atlas-map-tile img.leaflet-tile').first();
  await expect(tile).toBeVisible();
  await expect(tile).toHaveAttribute('src', /\/assets\/map-tiles\/errack-citadel\/\d+\/\d+\/\d+\.webp$/);

  const image = await tile.evaluate((element) => ({
    complete: element.complete,
    naturalWidth: element.naturalWidth,
    naturalHeight: element.naturalHeight,
  }));

  expect(image).toEqual({
    complete: true,
    naturalWidth: 512,
    naturalHeight: 512,
  });
  expect(fullMapRequests).toEqual([]);
});

test('Atlas pins and polygon bounds stay registered with raster tiles across LOD changes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:4321/maps/errack-citadel/');
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-atlas-ready', 'true');
  await expect(atlas.locator('[data-atlas-canvas]')).toHaveClass(/not-content/);
  const search = atlas.locator('.atlas__toolbar').getByRole('searchbox', { name: 'Find a place' });
  await search.fill('Valenheim');
  await atlas.locator('.atlas__toolbar .atlas-search__result').first().click();
  await atlas.locator('.leaflet-popup-close-button').click();
  const levels = new Set();

  async function checkRegistration() {
    await expect.poll(async () => {
      const result = await atlas.evaluate((root) => {
        const data = JSON.parse(root.querySelector('[data-atlas-payload]').textContent);
        const marker = data.markers.find((item) => item.title === 'Valenheim');
        const region = data.regions.find((item) => item.title === 'Okse Dominion');
        const zoom = Number(root.dataset.atlasZoom);
        const nativeZoom = Math.max(data.tiles.minNativeZoom, Math.min(data.tiles.maxNativeZoom, Math.round(zoom)));
        const level = nativeZoom + data.tiles.zoomOffset;
        const tileSize = data.tiles.tileSize;
        const tile = Array.from(root.querySelectorAll('img.leaflet-tile-loaded')).find((image) => {
          const match = image.src.match(/\\/(\\d+)\\/(\\d+)\\/(\\d+)\\.webp$/);
          return match && Number(match[1]) === level && image.complete && image.naturalWidth === tileSize;
        });
        const pin = root.querySelector('.leaflet-marker-icon[title="Valenheim"]');
        const polygon = root.querySelector('path.atlas-region');
        if (!tile || !pin || !polygon) return null;
        const [, , row, column] = tile.src.match(/\\/(\\d+)\\/(\\d+)\\/(\\d+)\\.webp$/);
        const tileRect = tile.getBoundingClientRect();
        const pinRect = pin.getBoundingClientRect();
        const polygonRect = polygon.getBoundingClientRect();
        const scaleX = tileRect.width / tileSize * 2 ** nativeZoom;
        const scaleY = tileRect.height / tileSize * 2 ** nativeZoom;
        const originX = tileRect.left - Number(column) * tileRect.width;
        const originY = tileRect.top - Number(row) * tileRect.height;
        const project = (point) => [
          originX + point.x / 100 * data.tiles.width * scaleX,
          originY + point.y / 100 * data.tiles.height * scaleY,
        ];
        const [x, y] = project(marker);
        const points = region.points.map(project);
        const style = getComputedStyle(tile);
        return {
          level,
          margin: [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft],
          error: Math.max(
            Math.abs(pinRect.left + pinRect.width / 2 - x),
            Math.abs(pinRect.top + pinRect.height / 2 - y),
            Math.abs(polygonRect.left - Math.min(...points.map((p) => p[0]))),
            Math.abs(polygonRect.top - Math.min(...points.map((p) => p[1]))),
            Math.abs(polygonRect.right - Math.max(...points.map((p) => p[0]))),
            Math.abs(polygonRect.bottom - Math.max(...points.map((p) => p[1]))),
          ),
        };
      });
      if (!result || !result.margin.every((margin) => margin === '0px') || result.error > 3) return false;
      levels.add(result.level);
      return true;
    }, { timeout: 10_000 }).toBe(true);
  }

  await checkRegistration();
  for (let step = 0; step < 4; step++) {
    const zoomOut = atlas.locator('.leaflet-control-zoom-out');
    if ((await zoomOut.getAttribute('class')).includes('leaflet-disabled')) break;
    const previous = await atlas.getAttribute('data-atlas-zoom');
    await zoomOut.click();
    await expect(atlas).not.toHaveAttribute('data-atlas-zoom', previous);
    await checkRegistration();
  }
  expect(levels.size).toBeGreaterThanOrEqual(2);
});
