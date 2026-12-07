import { test, expect } from '@playwright/test';

const url = 'http://127.0.0.1:4321/glossary/';
test('glossary search filters terms and a fragment targets its definition', async ({ page }) => {
  await page.goto(url + '#muld');
  await expect(page.locator('#muld')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search terms' });
  await search.fill('solid matter');
  await expect(page.locator('#muld')).toBeVisible();
  await expect(page.locator('#resonance')).toBeHidden();
  await search.fill('not-a-codex-term');
  await expect(page.getByText('No matching terms.')).toBeVisible();
  await search.clear();
  await expect(page.locator('#resonance')).toBeVisible();
});

test('definitions and article links remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(url + '#muld');
    await expect(page.locator('#muld')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read the Muld article' })).toBeVisible();
  } finally {
    await context.close();
  }
});
