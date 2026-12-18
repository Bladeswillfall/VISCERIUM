import { test, expect } from '@playwright/test';

const base = 'http://127.0.0.1:4321';

test('draft community guidelines are reachable from the footer and link to privacy and complaints', async ({ page }) => {
  await page.goto(base);
  await page.getByRole('navigation', { name: 'Codex destinations' })
    .getByRole('link', { name: 'Community guidelines' }).click();
  await expect(page).toHaveURL(/\/community-guidelines\/$/);
  await expect(page.getByRole('heading', { name: 'Community guidelines', exact: true })).toBeVisible();
  const article = page.locator('[data-draft-footer-page]');
  await expect(article.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy/');
  await expect(article.getByRole('link', { name: 'copyright complaints procedure' })).toHaveAttribute('href', '/copyright/#copyright-complaints');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});
