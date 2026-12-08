import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const source = 'http://127.0.0.1:4321/the-wyrd/muld/';
const target = '/the-wyrd/resonance/';

test('a floating preview renders article content without moving the source article', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await link.scrollIntoViewIfNeeded();
  const before = await link.boundingBox();
  let articleRequests = 0;
  page.on('request', (request) => { if (new URL(request.url()).pathname === target) articleRequests++; });
  await link.hover();
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('The manipulation of matter through attunement to the Wyrdweave');
  expect(articleRequests).toBe(0);
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
  expect(articleRequests).toBe(1);
  expect(await link.boundingBox()).toEqual(before);
  const pin = preview.getByRole('button', { name: 'Pin preview', exact: true });
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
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
  await preview.getByRole('button', { name: 'Maximise' }).click();
  await expect(preview.getByRole('button', { name: 'Restore' })).toBeVisible();
  // Maximising must widen the article itself, not just the window.
  const readingWidth = () => preview.locator('.codex-article-preview-body .sl-markdown-content').evaluate((element) => {
    const body = element.parentElement;
    const style = getComputedStyle(body);
    const available = body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return element.getBoundingClientRect().width / available;
  });
  await expect.poll(readingWidth).toBeGreaterThan(0.98);
  await preview.getByRole('button', { name: 'Restore' }).click();
  await expect(preview.getByRole('button', { name: 'Maximise' })).toBeVisible();
  await preview.getByRole('button', { name: 'Maximise' }).click();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await page.mouse.move(1, 1);
  await link.hover();
  await expect(preview.getByRole('button', { name: 'Expand preview' })).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Restore' })).toHaveCount(0);
  await page.keyboard.press('Escape');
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
  await preview.getByRole('button', { name: 'Expand preview' }).click();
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
    await expect(preview.getByRole('button', { name: 'Expand preview' })).toBeVisible();
    await preview.getByRole('button', { name: 'Expand preview' }).click();
    await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
    const result = await new AxeBuilder({ page })
      .include('.codex-preview-bar')
      .include('.codex-article-preview > footer')
      .withRules(['color-contrast', 'button-name', 'link-name'])
      .analyze();
    expect(result.violations).toEqual([]);
    await preview.getByRole('button', { name: 'Close article preview' }).click();
    await expect(preview).toBeHidden();
  });
}

test('readers can disable previews across reloads without disabling links', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await page.locator('[data-reader-settings-trigger]').click();
  await page.locator('label:has([data-reader-previews-toggle])').click();
  await page.locator('[data-reader-settings-close]').click();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true })).toHaveCount(0);
  await page.reload();
  await link.hover();
  await page.waitForTimeout(750);
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true })).toHaveCount(0);
  await link.click();
  await expect(page).toHaveURL(/\/the-wyrd\/resonance\/$/);
});

test('brief pointer movement does not open a preview', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await link.hover();
  await page.mouse.move(1, 1);
  await page.waitForTimeout(750);
  await expect(page.getByRole('dialog', { name: 'Resonance' })).toBeHidden();
});

for (const [width, height] of [[120, 240], [240, 120]]) {
  test(`compact artwork adapts to ${width} by ${height} images`, async ({ page }) => {
    await page.route('**/article-previews.json', (route) => route.fulfill({ json: {
      [target]: { title: 'Resonance', description: 'Public lore', image: '/assets/images/preview-test.svg', imageAlt: 'Test artwork' },
    } }));
    await page.route('**/assets/images/preview-test.svg', (route) => route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="gray"/></svg>`,
    }));
    await page.goto(source);
    const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const preview = page.getByRole('dialog', { name: 'Resonance' });
    const image = preview.getByRole('img', { name: 'Test artwork' });
    const description = preview.getByText('Public lore', { exact: true });
    await expect(image).toBeVisible();
    await expect.poll(async () => {
      const art = await image.boundingBox();
      const copy = await description.boundingBox();
      return width < height ? art.x > copy.x : art.y + art.height <= copy.y;
    }).toBe(true);
  });
}

test('compact previews respect the sensitive artwork preference', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('viscerium-conceal-sensitive-media', 'true'));
  await page.route('**/article-previews.json', (route) => route.fulfill({ json: {
    [target]: { title: 'Resonance', description: 'Public lore', image: '/assets/images/preview-sensitive.svg', imageAlt: 'Test artwork' },
  } }));
  await page.route('**/assets/images/preview-sensitive.svg', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="240"><rect width="100%" height="100%" fill="gray"/></svg>',
  }));
  await page.goto(source);
  await page.evaluate(() => {
    document.querySelector('[data-sensitive-media-manifest]').content.textContent = JSON.stringify([
      { asset: 'preview-sensitive.svg', sensitive: true, warnings: ['disturbing-imagery'] },
    ]);
  });
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  const image = preview.getByRole('img', { name: 'Test artwork' });
  await expect(image).toHaveCSS('filter', /blur/);
  await preview.getByRole('button', { name: /Reveal image/ }).click();
  await expect(image).toHaveCSS('filter', 'none');
});


test('wrapped and direct preview headings do not overlap their paragraphs', async ({ page }) => {
  await page.route('**' + target, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<div class="codex-editorial-article"><p>Introduction</p><div class="sl-heading-wrapper level-h2"><h2>Warfare</h2></div><p>First paragraph beneath the section.</p><div class="sl-heading-wrapper level-h3"><h3>Environmental control</h3></div><p>First paragraph beneath the subsection.</p><h2>Utility</h2><p>First paragraph beneath a direct heading.</p></div>',
  }));
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await page.evaluate(() => document.fonts.ready);
  for (const [heading, paragraph] of [
    ['Warfare', 'First paragraph beneath the section.'],
    ['Environmental control', 'First paragraph beneath the subsection.'],
    ['Utility', 'First paragraph beneath a direct heading.'],
  ]) {
    const title = preview.getByRole('heading', { name: heading, exact: true });
    const prose = preview.getByText(paragraph, { exact: true });
    await expect(title).toBeVisible();
    const titleBottom = await title.evaluate((element) => {
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(element);
      return Math.max(element.getBoundingClientRect().bottom, range.getBoundingClientRect().bottom);
    });
    const paragraphTop = await prose.evaluate((element) => {
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().top;
    });
    expect(paragraphTop - titleBottom).toBeGreaterThanOrEqual(2);
  }
});
