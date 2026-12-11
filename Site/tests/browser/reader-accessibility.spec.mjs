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
    await expect.poll(() => toggle.evaluate((input) => {
      const track = input.nextElementSibling;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      function luminance(colour) {
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
      }
      const colours = [
        luminance(getComputedStyle(track).backgroundColor),
        luminance(getComputedStyle(track, '::after').backgroundColor),
      ].sort((a, b) => b - a);
      return (colours[0] + .05) / (colours[1] + .05);
    })).toBeGreaterThanOrEqual(3);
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

for (const [theme, width] of [['light', 390], ['dark', 1280]]) {
  test(`reading preset covers the homepage and Index in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((value) => localStorage.setItem('starlight-theme', value), theme);
    await page.goto(base + '/');
    const deck = page.locator('.home-hero__deck');
    const description = page.locator('.home-era-card__description').first();
    const recentTitle = page.locator('.recent__title');
    const brand = page.locator('#home-hero-title');
    const baseline = await deck.evaluate((node) => getComputedStyle(node).fontFamily);
    const brandFont = await brand.evaluate((node) => getComputedStyle(node).fontFamily);
    await page.locator('[data-reader-settings-trigger]').click();
    const toggle = page.getByRole('switch', { name: 'Dyslexia-friendly reading', exact: true });
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toBeChecked();
    await expect(deck).toHaveCSS('font-family', /Arial/);
    await expect(description).toHaveCSS('font-family', /Arial/);
    await expect(recentTitle).toHaveCSS('font-family', /Arial/);
    await expect(brand).toHaveCSS('font-family', brandFont);
    await page.goto(base + '/index/');
    await expect(page.locator('html')).toHaveAttribute('data-dyslexia-reading', '');
    await expect(page.locator('h1#_top')).toHaveCSS('font-family', /Arial/);
    await page.goto(base + '/');
    await page.locator('[data-reader-settings-trigger]').click();
    await expect(toggle).toBeChecked();
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).not.toBeChecked();
    await expect(deck).toHaveCSS('font-family', baseline);
  });
}

test('default interface uses the bundled Atkinson face and the reading preset remains separate', async ({ page }) => {
  await page.goto(base + '/');
  const root = page.locator('html');
  const settings = page.locator('[data-reader-settings-trigger]');
  await expect(settings).toHaveCSS('font-family', /Atkinson Hyperlegible Next/);
  for (const style of ['normal', 'italic']) {
    const loaded = await page.evaluate(async (style) => {
      const faces = await document.fonts.load(style + ' 600 16px "Atkinson Hyperlegible Next"');
      return faces.some((face) => face.status === 'loaded' && face.family.includes('Atkinson Hyperlegible Next'));
    }, style);
    expect(loaded).toBe(true);
  }
  await settings.click();
  const toggle = page.getByRole('switch', { name: 'Dyslexia-friendly reading', exact: true });
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(root).toHaveAttribute('data-dyslexia-reading', '');
  await expect(settings).toHaveCSS('font-family', /Arial/);
  await page.keyboard.press('Space');
  await expect(settings).toHaveCSS('font-family', /Atkinson Hyperlegible Next/);
});

test('settings theme buttons work without horizontal overflow on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(base + '/degel-system/errack/');
  await page.locator('[data-reader-settings-trigger]').click();
  const panel = page.getByRole('dialog', { name: 'Reader settings' });
  await expect(panel).toBeVisible();
  for (const theme of ['light', 'dark']) {
    const radio = panel.locator(`[data-reader-theme-option][value="${theme}"]`);
    await radio.locator('..').click();
    await expect(radio).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    // Header colour aliases stay dark-themed even when the settings panel is light.
    await expect.poll(() => panel.evaluate((node) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      function pixel(colour) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      }
      function luminance(rgb) {
        const [r, g, b] = rgb.slice(0, 3).map((channel) => {
          const value = channel / 255;
          return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
        });
        return .2126 * r + .7152 * g + .0722 * b;
      }
      const labels = node.querySelectorAll('h2, legend, strong, small, summary, .reader-settings-note, .reader-theme-options > label > span');
      return Array.from(labels, (label) => {
        const foreground = luminance(pixel(getComputedStyle(label).color));
        let background = pixel(getComputedStyle(label).backgroundColor);
        for (let parent = label.parentElement; background[3] === 0 && parent; parent = parent.parentElement) {
          background = pixel(getComputedStyle(parent).backgroundColor);
        }
        const back = luminance(background);
        return (Math.max(foreground, back) + .05) / (Math.min(foreground, back) + .05);
      }).reduce((minimum, ratio) => Math.min(minimum, ratio), Infinity);
    })).toBeGreaterThanOrEqual(4.5);
    for (const row of await panel.locator('.reader-settings-switch-row').all()) {
      expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
  }
});
