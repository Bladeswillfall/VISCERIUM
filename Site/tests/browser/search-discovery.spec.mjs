import { test, expect } from '@playwright/test';

test('search filters work on mobile, preserve text and reset', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:4321/');
  await page.keyboard.press('Control+K');
  const dialog = page.locator('#telescope-dialog');
  await expect(dialog).toBeVisible();
  const era = dialog.getByLabel('Era', { exact: true });
  const category = dialog.getByLabel('Category', { exact: true });
  const type = dialog.getByLabel('Article type', { exact: true });
  const query = dialog.locator('#telescope-search-input');
  await expect(era).toHaveAccessibleName('Era');
  await expect(category).toHaveAccessibleName('Category');
  await expect(type).toHaveAccessibleName('Article type');
  await era.selectOption('CITADEL');
  await expect(dialog).toHaveAttribute('data-search-scope', 'CITADEL');
  await query.fill('Okse');
  await category.selectOption('Nations');
  await expect(query).toHaveValue('Okse');
  await expect(dialog.locator('#telescope-results [data-path]').filter({ hasText: /Okse/i }).first()).toBeVisible();
  expect(await type.locator('option').count()).toBeGreaterThan(1);
  await type.selectOption({ index: 1 });
  await expect(query).toHaveValue('Okse');
  await dialog.getByRole('button', { name: 'Reset filters' }).click();
  await expect(era).toHaveValue('context');
  await expect(category).toHaveValue('');
  await expect(type).toHaveValue('');
  await era.selectOption('Universal');
  await expect(dialog).toHaveAttribute('data-search-scope', 'Universal');
  await dialog.getByRole('button', { name: 'Reset filters' }).click();
  await expect(era).toHaveValue('context');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1280]) {
    test(`search header fits ${theme} theme at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript((value) => localStorage.setItem('starlight-theme', value), theme);
      await page.goto('http://127.0.0.1:4321/');
      await page.keyboard.press('Control+K');
      const dialog = page.locator('#telescope-dialog');
      const filters = dialog.getByRole('group', { name: 'Search filters' });
      await expect(filters).toBeVisible();
      const controls = filters.locator('select, button');
      for (const control of await controls.all()) {
        const box = await control.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      const input = dialog.getByRole('combobox', { name: 'Search the Codex' });
      await expect(input).toBeFocused();
      const state = await input.evaluate((element) => {
        const style = getComputedStyle(element);
        return { outline: style.outlineStyle, width: style.outlineWidth, color: style.color, background: style.backgroundColor };
      });
      expect(state.outline).toBe('solid');
      expect(parseFloat(state.width)).toBeGreaterThanOrEqual(2);
      expect(state.color).not.toBe(state.background);
      await filters.getByLabel('Era', { exact: true }).selectOption('Universal');
      await expect(filters.locator('[data-telescope-scope-label]')).toHaveText('Search scope: Universal only');
      await filters.getByRole('button', { name: 'Reset filters' }).click();
      await expect(filters.getByLabel('Era', { exact: true })).toHaveValue('context');
      await dialog.getByRole('tab', { name: 'Recent' }).click();
      await expect(dialog.locator('#telescope-recent-section')).toBeVisible();
      await dialog.getByRole('tab', { name: 'Search' }).click();
      await expect(dialog.locator('#telescope-search-section')).toBeVisible();
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toBeHidden();
    });
  }
}
