import { test, expect } from '@playwright/test';

const preview = 'http://127.0.0.1:4321';

test.describe('desktop sidebar editorial hierarchy', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('uses Cinzel selectively, a 14px depth step, and larger structural icons', async ({ page }) => {
    await page.goto(`${preview}/eras/citadel/`, { waitUntil: 'networkidle' });

    const geometry = await page.evaluate(() => {
      const sidebar = document.querySelector('#starlight__sidebar');
      const rootRow = document.querySelector('[data-sidebar-row="Degel System"] > details > summary');
      const rootLabel = rootRow?.querySelector('.large');
      const rootIcon = rootRow?.querySelector('.codex-icon');
      const eraBranch = document.querySelector('[data-era-sidebar-branch="CITADEL"]');
      const eraRow = eraBranch?.querySelector(':scope > details > summary');
      const eraLabel = eraRow?.querySelector('.large');
      const eraIcon = eraRow?.querySelector('.codex-icon');
      const categoryRow = eraBranch?.querySelector('[data-sidebar-row="Events"] > details > summary');
      const categoryLabel = categoryRow?.querySelector('.large');
      const categoryIcon = categoryRow?.querySelector('.codex-icon');
      const leafRow = eraBranch?.querySelector('[data-sidebar-row="Relationships"] > a');
      const leafIcon = leafRow?.querySelector('.codex-icon');
      const eraList = eraBranch?.parentElement;
      const categoryList = categoryRow?.closest('li')?.parentElement;
      const eventList = categoryRow?.closest('details')?.querySelector(':scope > .sidebar-list');

      if (!(sidebar instanceof HTMLElement)
        || !(rootRow instanceof HTMLElement)
        || !(rootLabel instanceof HTMLElement)
        || !(rootIcon instanceof HTMLElement)
        || !(eraBranch instanceof HTMLElement)
        || !(eraRow instanceof HTMLElement)
        || !(eraLabel instanceof HTMLElement)
        || !(eraIcon instanceof HTMLElement)
        || !(categoryRow instanceof HTMLElement)
        || !(categoryLabel instanceof HTMLElement)
        || !(categoryIcon instanceof HTMLElement)
        || !(leafRow instanceof HTMLElement)
        || !(leafIcon instanceof HTMLElement)
        || !(eraList instanceof HTMLElement)
        || !(categoryList instanceof HTMLElement)
        || !(eventList instanceof HTMLElement)) {
        throw new Error('Missing desktop sidebar hierarchy fixtures');
      }

      const style = (node) => getComputedStyle(node);
      const px = (value) => Number.parseFloat(value);

      return {
        sidebarWidth: sidebar.getBoundingClientRect().width,
        rootFontFamily: style(rootLabel).fontFamily,
        eraFontFamily: style(eraLabel).fontFamily,
        categoryFontFamily: style(categoryLabel).fontFamily,
        leafFontFamily: style(leafRow).fontFamily,
        rootFontSize: px(style(rootLabel).fontSize),
        eraFontSize: px(style(eraLabel).fontSize),
        categoryFontSize: px(style(categoryLabel).fontSize),
        leafFontSize: px(style(leafRow).fontSize),
        rootFontWeight: style(rootLabel).fontWeight,
        eraFontWeight: style(eraLabel).fontWeight,
        rootIconSize: rootIcon.getBoundingClientRect().width,
        eraIconSize: eraIcon.getBoundingClientRect().width,
        categoryIconSize: categoryIcon.getBoundingClientRect().width,
        leafIconSize: leafIcon.getBoundingClientRect().width,
        eraIndent: px(style(eraList).marginInlineStart),
        categoryIndent: px(style(categoryList).marginInlineStart),
        leafIndent: px(style(eventList).marginInlineStart),
      };
    });

    expect(geometry.sidebarWidth).toBeCloseTo(288, 0);
    expect(geometry.rootFontFamily.toLowerCase()).toContain('cinzel');
    expect(geometry.eraFontFamily.toLowerCase()).toContain('cinzel');
    expect(geometry.categoryFontFamily.toLowerCase()).not.toContain('cinzel');
    expect(geometry.leafFontFamily.toLowerCase()).not.toContain('cinzel');
    expect(geometry.rootFontSize).toBeCloseTo(20, 1);
    expect(geometry.eraFontSize).toBeCloseTo(18, 1);
    expect(geometry.categoryFontSize).toBeCloseTo(16, 1);
    expect(geometry.leafFontSize).toBeCloseTo(14, 1);
    expect(geometry.rootFontWeight).toBe('400');
    expect(geometry.eraFontWeight).toBe('400');
    expect(geometry.rootIconSize).toBeCloseTo(19, 1);
    expect(geometry.eraIconSize).toBeCloseTo(18, 1);
    expect(geometry.categoryIconSize).toBeCloseTo(17, 1);
    expect(geometry.leafIconSize).toBeCloseTo(14, 1);
    expect(geometry.eraIndent).toBeCloseTo(14, 1);
    expect(geometry.categoryIndent).toBeCloseTo(14, 1);
    expect(geometry.leafIndent).toBeCloseTo(14, 1);
  });

  test('visually de-emphasises folders that have no published articles', async ({ page }) => {
    await page.goto(`${preview}/eras/citadel/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Show sidebar' }).click();

    const era = page.locator('[data-era-sidebar-branch="CITADEL"]');
    const populated = era.locator('[data-sidebar-row="Events"] > details > summary .large');
    const empty = era.locator('[data-sidebar-row="Professions"] > .empty-group .large');

    await expect(populated).toBeVisible();
    await expect(empty).toBeVisible();
    await expect(era.locator('[data-sidebar-row="Professions"] > .empty-group')).toHaveAttribute('aria-disabled', 'true');

    const populatedWeight = await populated.evaluate((element) => Number.parseInt(getComputedStyle(element).fontWeight, 10));
    const emptyWeight = await empty.evaluate((element) => Number.parseInt(getComputedStyle(element).fontWeight, 10));
    expect(emptyWeight).toBe(400);
    expect(emptyWeight).toBeLessThan(populatedWeight);

    const populatedColor = await populated.evaluate((element) => getComputedStyle(element).color);
    const emptyColor = await empty.evaluate((element) => getComputedStyle(element).color);
    expect(emptyColor).not.toBe(populatedColor);

    const emptyIcon = era.locator('[data-sidebar-row="Professions"] > .empty-group .codex-icon');
    const populatedIcon = era.locator('[data-sidebar-row="Events"] > details > summary .codex-icon');
    const emptyIconOpacity = await emptyIcon.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity));
    const populatedIconOpacity = await populatedIcon.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity));
    expect(emptyIconOpacity).toBeLessThan(populatedIconOpacity);
  });

  test('retains the subdued hierarchy and touch target on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${preview}/eras/citadel/`, { waitUntil: 'networkidle' });
    const menuButton = page.locator('.sidebar > .sl-menu-button');
    await menuButton.click();
    await expect(page.locator('#starlight__sidebar:popover-open')).toBeVisible();

    const era = page.locator('[data-era-sidebar-branch="CITADEL"]');
    const populated = era.locator('[data-sidebar-row="Events"] > details > summary .large');
    const quietRow = era.locator('[data-sidebar-row="Professions"] > .empty-group');
    const quiet = quietRow.locator('.large');

    await expect(populated).toBeVisible();
    await expect(quiet).toBeVisible();

    const populatedWeight = await populated.evaluate((element) => Number.parseInt(getComputedStyle(element).fontWeight, 10));
    const quietWeight = await quiet.evaluate((element) => Number.parseInt(getComputedStyle(element).fontWeight, 10));
    const populatedColor = await populated.evaluate((element) => getComputedStyle(element).color);
    const quietColor = await quiet.evaluate((element) => getComputedStyle(element).color);
    const rowHeight = await quietRow.evaluate((element) => element.getBoundingClientRect().height);

    expect(quietWeight).toBe(400);
    expect(quietWeight).toBeLessThan(populatedWeight);
    expect(quietColor).not.toBe(populatedColor);
    expect(rowHeight).toBeGreaterThanOrEqual(44);
  });
});


test('open sidebar keeps its black background in both themes and reveals depth during interaction', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/eras/citadel/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  const sidebar = page.locator('#starlight__sidebar');
  const root = sidebar.locator('[data-sidebar-row="Eras"] > details > summary');
  const era = sidebar.locator('[data-era-sidebar-branch="CITADEL"] > details > summary');
  const leaf = sidebar.locator('[data-era-sidebar-branch="CITADEL"] [data-sidebar-row="Relationships"] > a');
  const background = (row) => row.evaluate((element) => getComputedStyle(element).backgroundColor);
  const clear = 'rgba(0, 0, 0, 0)';

  await expect(leaf).toBeVisible();
  await page.mouse.move(900, 100);
  const black = /^(?:rgb\(0, 0, 0\)|oklch\(0 0 0\))$/;
  await expect(sidebar).toHaveCSS('background-color', black);
  const label = root.locator('.large');
  const navColour = await label.evaluate((element) => getComputedStyle(element).color);
  for (const theme of ['light', 'dark']) {
    await page.locator('html').evaluate((element, value) => { element.dataset.theme = value; }, theme);
    await expect(sidebar).toHaveCSS('background-color', black);
    await expect(label).toHaveCSS('color', navColour);
    await leaf.hover();
    await expect.poll(() => background(leaf)).toBe('rgb(52, 52, 52)');
    await page.mouse.move(900, 100);
    await expect.poll(() => background(leaf)).toBe(clear);
  }
  for (const row of [root, era, leaf]) await expect.poll(() => background(row)).toBe(clear);

  await root.hover();
  await expect.poll(() => background(root)).toBe('rgb(34, 34, 34)');
  await era.hover();
  await expect.poll(() => background(era)).toBe('rgb(43, 43, 43)');
  expect(await background(root)).not.toBe(clear);
  await leaf.hover();
  await expect.poll(() => background(leaf)).toBe('rgb(52, 52, 52)');
  await page.mouse.move(900, 100);
  await expect.poll(() => background(leaf)).toBe(clear);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await leaf.hover();
  await expect.poll(() => background(leaf)).toBe('rgb(52, 52, 52)');
  await page.mouse.move(900, 100);
  await expect.poll(() => background(leaf)).toBe(clear);
});
