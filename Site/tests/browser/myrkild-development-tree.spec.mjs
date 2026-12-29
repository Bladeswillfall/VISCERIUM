import { test, expect } from '@playwright/test';

for (const width of [1440, 390]) {
  test('Myrkild developmental tree fits the article at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:4321/myrkildicary/myrkild/', { waitUntil: 'domcontentloaded' });
    const tree = page.locator('.relationship-explorer--embedded');
    await expect(tree).toHaveAttribute('data-relationship-ready', 'true');
    await expect(tree.locator('[data-relationship-canvas]')).toBeVisible();
    const list = tree.locator('[data-relationship-list]');
    await expect(list).toContainText('Uravand cell');
    await expect(list).toContainText('Host exposure');
    await expect(list).toContainText('Mutated construct');
    await expect(list).toContainText('Kildhornd');
    await expect(tree.locator('.relationship-explorer__toolbar')).toBeHidden();
    await expect(tree.locator('[data-relationship-details]')).toBeHidden();
    await expect(tree.locator('.relationship-explorer__mobile-controls')).toBeHidden();
    const textBounds = await list.boundingBox();
    expect(textBounds?.height).toBeLessThanOrEqual(1);
    expect(textBounds?.width).toBeLessThanOrEqual(1);
    const layout = await tree.evaluate(node => ({
      width: node.getBoundingClientRect().width,
      frame: node.querySelector('.relationship-explorer__frame').clientWidth,
      canvas: node.querySelector('[data-relationship-canvas]').clientWidth,
      graphHeight: node.querySelector('[data-relationship-canvas]').clientHeight,
      article: node.closest('.sl-markdown-content').getBoundingClientRect().width,
      document: document.documentElement.scrollWidth,
    }));
    expect(layout.width).toBeLessThanOrEqual(layout.article + 1);
    expect(layout.document).toBeLessThanOrEqual(width);
    expect(layout.canvas).toBeGreaterThanOrEqual(layout.frame);
    expect(layout.graphHeight).toBeGreaterThan(576);
  });
}

test('the embedded diagram has a readable text fallback without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4321/myrkildicary/myrkild/', { waitUntil: 'domcontentloaded' });
    const tree = page.locator('.relationship-explorer--embedded');
    await expect(tree.locator('[data-relationship-canvas]')).toBeHidden();
    await expect(tree.locator('[data-relationship-list]')).toBeVisible();
    await expect(tree.locator('[data-relationship-list]')).toContainText('Mutated construct');
  } finally {
    await context.close();
  }
});
