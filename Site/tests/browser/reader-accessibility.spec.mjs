import { test, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4321';

for (const theme of ['light', 'dark']) {
  test(`reading preset persists and reverses in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((value) => localStorage.setItem('starlight-theme', value), theme);
    await page.goto(base + '/degel-system/errack/');
    const root = page.locator('html');
    const paragraph = page.locator('.codex-editorial-article p').first();
    await expect(paragraph).toBeVisible();
    const normalFont = await paragraph.evaluate((node) => getComputedStyle(node).fontFamily);
    await page.locator('[data-reader-settings-trigger]').click();
    const toggle = page.getByRole('switch', { name: 'Dyslexia-friendly reading', exact: true });
    await expect(toggle).not.toBeChecked();
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toBeChecked();
    await expect(root).toHaveAttribute('data-dyslexia-reading', '');
    await expect(paragraph).toHaveCSS('font-family', /Arial/);
    await page.reload();
    await expect(root).toHaveAttribute('data-dyslexia-reading', '');
    await page.locator('[data-reader-settings-trigger]').click();
    await expect(toggle).toBeChecked();
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(root).not.toHaveAttribute('data-dyslexia-reading', '');
    await expect(paragraph).toHaveCSS('font-family', normalFont);
  });
}

test('optional shortcuts persist, respect active controls and open real navigation', async ({ page }) => {
  await page.goto(base + '/');
  const panel = page.locator('[data-reader-settings-panel]');
  const dialog = page.locator('#telescope-dialog');
  await page.keyboard.press('/');
  await expect(dialog).not.toBeVisible();
  await page.locator('[data-reader-settings-trigger]').click();
  const toggle = page.getByRole('switch', { name: 'Single-key shortcuts', exact: true });
  await expect(toggle).not.toBeChecked();
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked();
  await panel.getByText('Shortcut reference', { exact: true }).click();
  await expect(panel.getByText('Open Index', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.reload();
  await page.locator('body').focus();
  await page.keyboard.press('/');
  await expect(dialog).toBeVisible();
  const query = dialog.locator('#telescope-search-input');
  await query.fill('i');
  await expect(query).toHaveValue('i');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('s');
  await expect(panel).toBeVisible();
  await expect(toggle).toBeChecked();
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('i');
  await expect(page).toHaveURL(/\/index\/$/);
});
