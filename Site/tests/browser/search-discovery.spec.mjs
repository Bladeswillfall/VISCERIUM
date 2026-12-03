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
  await era.selectOption('CITADEL');
  await expect(dialog).toHaveAttribute('data-search-scope', 'CITADEL');
  await query.fill('Okse');
  await category.selectOption('Nations');
  await expect(query).toHaveValue('Okse');
  expect(await type.locator('option').count()).toBeGreaterThan(1);
  await type.selectOption({ index: 1 });
  await expect(query).toHaveValue('Okse');
  await dialog.getByRole('button', { name: 'Reset filters' }).click();
  await expect(era).toHaveValue('context');
  await expect(category).toHaveValue('');
  await expect(type).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
