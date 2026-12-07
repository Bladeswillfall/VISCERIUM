import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const source = 'http://127.0.0.1:4321/the-wyrd/muld/';
const target = '/the-wyrd/resonance/';

test('a floating preview renders article content without moving the source article', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await link.scrollIntoViewIfNeeded();
  const before = await link.boundingBox();
  await link.hover();
  await expect(preview).toBeVisible();
  await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
  expect(await link.boundingBox()).toEqual(before);
  const body = preview.getByRole('region', { name: 'Article content' });
  await body.evaluate((node) => { node.scrollTop = 100; });
  const readingPosition = await body.evaluate((node) => node.scrollTop);
  expect(readingPosition).toBeGreaterThan(0);
  await preview.getByRole('button', { name: 'Pin', exact: true }).click();
  expect(await body.evaluate((node) => node.scrollTop)).toBe(readingPosition);
  const bar = preview.locator('.codex-preview-bar h2');
  const start = await bar.boundingBox();
  const rect = await preview.boundingBox();
  const direction = rect.x > 100 ? -60 : 60;
  await page.mouse.move(start.x + 12, start.y + 8);
  await page.mouse.down();
  await page.mouse.move(start.x + 12 + direction, start.y + 8, { steps: 5 });
  await page.mouse.up();
  expect((await preview.boundingBox()).x).not.toBe(rect.x);
  await page.mouse.move(1, 1);
  await expect(preview).toBeVisible();
  const detached = await preview.boundingBox();
  await preview.getByRole('button', { name: 'Expand' }).click();
  expect((await preview.boundingBox()).width).toBeGreaterThan(detached.width);
  await preview.getByRole('button', { name: 'Restore' }).click();
  const restored = await preview.boundingBox();
  for (const key of ['x', 'y', 'width', 'height']) {
    expect(Math.abs(restored[key] - detached[key])).toBeLessThanOrEqual(1);
  }
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/the-wyrd\/resonance\/$/);
});

test('explicit keyboard preview excludes executable and storyteller content', async ({ page }) => {
  await page.route('**' + target, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<div class="codex-editorial-article"><p>Public lore</p><a href="../muld/">Relative link</a><script>window.previewExecuted = true</script><img src="https://example.invalid/track.png"><!-- viscerium:storyteller:start --><p>Storyteller secret</p><!-- viscerium:storyteller:end --></div>',
  }));
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await expect(preview).toContainText('Public lore');
  await expect(preview).not.toContainText('Storyteller secret');
  await expect(preview.getByRole('link', { name: 'Relative link' })).toHaveAttribute('href', 'http://127.0.0.1:4321/the-wyrd/muld/');
  await expect(preview.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.previewExecuted)).toBeUndefined();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

for (const theme of ['light', 'dark']) {
  test(`preview controls and full-article link have readable contrast in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('starlight-theme', value), theme);
    await page.goto(source);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const preview = page.getByRole('dialog', { name: 'Resonance' });
    await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
    const result = await new AxeBuilder({ page })
      .include('.codex-preview-bar')
      .include('.codex-article-preview > footer')
      .withRules(['color-contrast'])
      .analyze();
    expect(result.violations).toEqual([]);
    await preview.getByRole('button', { name: 'Close article preview' }).click();
    await expect(preview).toBeHidden();
  });
}
