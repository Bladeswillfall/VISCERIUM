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
    await expect(tree.locator('[data-relationship-layout]').first()).toHaveValue('dagre');
    const layout = await tree.evaluate(node => ({
      width: node.getBoundingClientRect().width,
      article: node.closest('.sl-markdown-content').getBoundingClientRect().width,
      document: document.documentElement.scrollWidth,
    }));
    expect(layout.width).toBeLessThanOrEqual(layout.article + 1);
    expect(layout.document).toBeLessThanOrEqual(width);
  });
}
