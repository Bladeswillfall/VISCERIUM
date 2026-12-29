import { test, expect } from '@playwright/test';

const url = 'http://127.0.0.1:4321/myrkildicary/myrkild/';
async function expectNodeLinkAlignment(tree, id) {
  const link = tree.locator('[data-diagram-article="' + id + '"]');
  const node = tree.locator('[data-diagram-node="' + id + '"] rect');
  const [linkBox, nodeBox] = await Promise.all([link.boundingBox(), node.boundingBox()]);
  expect(linkBox).not.toBeNull();
  expect(nodeBox).not.toBeNull();
  for (const dimension of ['x', 'y', 'width', 'height']) {
    expect(Math.abs(linkBox[dimension] - nodeBox[dimension]), id + ' ' + dimension).toBeLessThan(2);
  }
}

for (const width of [1440, 390, 402]) {
  test('Myrkild developmental schematic fits the article at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const tree = page.locator('.relationship-explorer--embedded');
    const diagram = tree.locator('.relationship-diagram');
    await expect(diagram).toBeVisible();
    await expect(diagram.locator('[data-diagram-node]')).toHaveCount(11);
    await expect(diagram.locator('[data-diagram-edge]')).toHaveCount(13);
    await expect(diagram.locator('[data-diagram-edge="T-X"]')).toHaveCount(1);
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
      frame: node.querySelector('.relationship-explorer__frame').clientWidth,
      scroll: node.querySelector('.relationship-explorer__frame').scrollWidth,
      centreOffset: Math.abs(
        node.querySelector('svg').getBoundingClientRect().left + node.querySelector('svg').getBoundingClientRect().width / 2
        - (node.querySelector('.relationship-explorer__frame').getBoundingClientRect().left
          + node.querySelector('.relationship-explorer__frame').getBoundingClientRect().width / 2)
      ),
    }));
    expect(sizes.width).toBeLessThanOrEqual(sizes.article + 1);
    expect(sizes.document).toBeLessThanOrEqual(width);
    expect(sizes.diagram).toBeLessThanOrEqual(sizes.frame + 1);
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.frame + 1);
    expect(sizes.centreOffset).toBeLessThan(2);
    for (const id of ['K', 'P']) await expectNodeLinkAlignment(tree, id);
    const enlarge = tree.getByRole('checkbox', { name: 'Enlarge diagram' });
    if (width < 650) {
      await expect(enlarge).toBeVisible();
      await enlarge.check();
      const enlarged = await tree.evaluate(node => {
        const frame = node.querySelector('.relationship-explorer__frame');
        return {
          width: node.querySelector('svg').getBoundingClientRect().width,
          centreError: Math.abs(frame.scrollLeft - (frame.scrollWidth - frame.clientWidth) / 2),
          documentWidth: document.documentElement.scrollWidth,
        };
      });
      expect(enlarged.width).toBeGreaterThanOrEqual(650);
      expect(enlarged.centreError).toBeLessThan(2);
      expect(enlarged.documentWidth).toBeLessThanOrEqual(width);
      for (const id of ['K', 'P']) await expectNodeLinkAlignment(tree, id);
      await enlarge.uncheck();
      await expect.poll(() => diagram.evaluate(svg => svg.getBoundingClientRect().width)).toBeLessThanOrEqual(sizes.frame + 1);
    } else {
      await expect(enlarge).toBeHidden();
    }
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

test('linked diagram nodes open existing article previews and navigate to the article', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  const tree = page.locator('.relationship-explorer--embedded');
  for (const [title, id, route] of [
    ['Kildhornd', 'K', '/myrkildicary/kildhornd/'],
    ['Purespawn', 'P', '/myrkildicary/purespawn/'],
  ]) {
    const link = tree.getByRole('link', { name: title, exact: true });
    await expect(link).toHaveAttribute('href', route);
    await expect(tree.getByRole('button', { name: 'Preview ' + title, exact: true })).toBeAttached();
    await link.scrollIntoViewIfNeeded();
    await expectNodeLinkAlignment(tree, id);
    await link.hover();
    const preview = page.getByRole('dialog', { name: title, exact: true });
    await expect(preview).toBeVisible();
    await expect(preview.getByRole('link', { name: 'Read full article' })).toHaveAttribute('href', 'http://127.0.0.1:4321' + route);
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();
    await page.mouse.move(1, 1);
  }
  const purespawn = tree.getByRole('link', { name: 'Purespawn', exact: true });
  await purespawn.focus();
  await expect(page.getByRole('dialog', { name: 'Purespawn', exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/myrkildicary\/purespawn\/$/);
});

test('diagram article links remain usable in the enlarged mobile view', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto(url);
  const tree = page.locator('.relationship-explorer--embedded');
  await tree.getByRole('checkbox', { name: 'Enlarge diagram' }).check();
  await tree.getByRole('link', { name: 'Kildhornd', exact: true }).click();
  await expect(page).toHaveURL(/\/myrkildicary\/kildhornd\/$/);
});
