import { test, expect } from '@playwright/test';

const baseUrl = process.env.SUPPORT_TEST_BASE_URL ?? process.env.CONTACT_TEST_BASE_URL ?? 'http://127.0.0.1:4321';
const supportUrl = `${baseUrl}/support/`;

test.use({ viewport: { width: 1280, height: 900 } });

const readSurface = (locator) => locator.evaluate((element) => {
  const style = getComputedStyle(element);
  const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return {
    background: style.backgroundColor,
    color: style.color,
    radius: Number.parseFloat(style.borderRadius),
    heightRem: element.getBoundingClientRect().height / rootFontSize,
  };
});

test('support hero wordmark stays clear of the intro copy at desktop widths', async ({ page }) => {
  for (const width of [1280, 1830]) {
    await page.setViewportSize({ width, height: 1024 });
    await page.goto(supportUrl, { waitUntil: 'networkidle' });

    const wordmarkBox = await page.locator('.support-wordmark').boundingBox();
    const copyBox = await page.locator('.support-hero__copy').boundingBox();
    if (!wordmarkBox || !copyBox) throw new Error(`Support hero geometry was unavailable at ${width}px`);

    expect(wordmarkBox.x + wordmarkBox.width).toBeLessThan(copyBox.x);
  }
});

test('support provides working routes to current public channels', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await page.goto(supportUrl, { waitUntil: 'networkidle' });
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme; }, theme);
    const github = page.getByRole('link', { name: /View the GitHub repository/ });
    await expect(github).toHaveAttribute('href', 'https://github.com/Bladeswillfall/VISCERIUM');
    const issues = page.getByRole('link', { name: /Report a site bug/ });
    await expect(issues).toHaveAttribute('href', /github\.com\/Bladeswillfall\/VISCERIUM\/issues\/new\?template=bug_report\.yml/);
    const social = page.getByRole('link', { name: /Bluesky/ });
    await expect(social).toBeVisible();
    await expect(social).toHaveAttribute('href', /bsky\.app\/profile\/viscerium\.bsky\.social/);
    await expect(page.getByRole('link', { name: /Contact us/ })).toHaveAttribute('href', '/contact/');
    const surface = await readSurface(issues);
    expect(surface.background).not.toBe(surface.color);
  }
});

test('issue links remain within the viewport on mobile and desktop', async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(supportUrl, { waitUntil: 'networkidle' });
    const issues = page.locator('.support-card');
    await expect(issues).toHaveCount(5);
    const bounds = await issues.evaluateAll((elements) => elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    }));
    for (const [index, rect] of bounds.entries()) {
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(width + 1);
      if (index > 0) expect(rect.top).toBeGreaterThanOrEqual(bounds[index - 1].bottom - 1);
    }
  }
});
