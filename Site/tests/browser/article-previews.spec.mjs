import { test, expect } from '@playwright/test';

test('article link preview is dismissible and ordinary navigation still works', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/the-wyrd/muld/');
  const link = page.locator('.codex-editorial-article a[href="/the-wyrd/resonance/"]').first();
  await expect(page.locator('.codex-article-preview')).toHaveCount(1);
  await link.hover();
  const preview = page.locator('.codex-article-preview');
  await expect(preview).toContainText('Resonance');
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await link.focus();
  await expect(preview).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/the-wyrd\/resonance\/$/);
});
