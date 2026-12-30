import { test, expect } from '@playwright/test';

const url = 'http://127.0.0.1:4321/myrkildicary/myrkild/';
for (const width of [1440, 390]) {
  test('Myrkild developmental schematic fits the article at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const tree = page.locator('.relationship-explorer--embedded');
    const diagram = tree.locator('.relationship-diagram');
    await expect(diagram).toBeVisible();
    await expect(diagram.locator('[data-diagram-node]')).toHaveCount(11);
    await expect(diagram.locator('[data-diagram-edge]')).toHaveCount(13);
    await expect(diagram.locator('[data-diagram-edge="T-X"]')).toHaveAttribute('class', /--feedback/);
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
    const sizes = await tree.evaluate(node => ({
      width: node.getBoundingClientRect().width,
      article: node.closest('.sl-markdown-content').getBoundingClientRect().width,
      document: document.documentElement.scrollWidth,
      diagram: node.querySelector('svg').getBoundingClientRect().width,
    }));
    expect(sizes.width).toBeLessThanOrEqual(sizes.article + 1);
    expect(sizes.document).toBeLessThanOrEqual(width);
    expect(sizes.diagram).toBeGreaterThanOrEqual(650);
    const overlaps = await diagram.evaluate(svg => {
      const rects = [...svg.querySelectorAll('[data-diagram-node] rect')].map(rect => rect.getBBox());
      const labels = [...svg.querySelectorAll('[data-diagram-label]')].map(text => text.getBBox());
      return labels.filter(a => rects.some(b => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y)).length;
    });
    expect(overlaps).toBe(0);
  });
}

test('the authored diagram and accessible text remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const tree = page.locator('.relationship-explorer--embedded');
    await expect(tree.locator('.relationship-diagram')).toBeVisible();
    await expect(tree.locator('[data-relationship-list]')).toContainText('Mutated construct');
  } finally {
    await context.close();
  }
});
