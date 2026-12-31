import { test, expect } from '@playwright/test';

const preview = 'http://127.0.0.1:4321';
const phone = { width: 390, height: 844 };

async function useAtlasMarkerFixture(page) {
  await page.route('**/maps/harth-citadel/', async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace(
      /(<script[^>]*data-atlas-payload[^>]*>)([\s\S]*?)(<\/script>)/,
      (_, opening, json, closing) => {
        const payload = JSON.parse(json);
        payload.markers = [{ title: 'Review Harbour', x: 50, y: 50, type: 'city', page: '/start-here/' }];
        return opening + JSON.stringify(payload) + closing;
      },
    );
    await route.fulfill({ response, body: html });
  });
}

for (const mobile of [false, true]) {
  test(`relationship search announces results and retains focus on ${mobile ? 'mobile' : 'desktop'}`, async ({ page }) => {
    await page.setViewportSize(mobile ? phone : { width: 1440, height: 1000 });
    await page.goto(`${preview}/relationships/`);
    const root = page.locator('[data-relationship-explorer]');
    await expect(root).toHaveAttribute('data-relationship-ready', 'true');
    await expect(root.getByRole('region', { name: 'Relationship list', exact: true })).toBeVisible();
    await expect(root.getByRole('group', {
      name: mobile ? 'Mobile relationship controls' : 'Relationship graph controls', exact: true,
    })).toBeVisible();
    const trigger = root.getByRole('button', { name: 'Search relationships', exact: true });
    if (mobile) await trigger.click();
    const shell = mobile ? root.locator('#relationship-mobile-search') : root.locator('.relationship-explorer__toolbar');
    const search = shell.getByRole('searchbox', { includeHidden: true });
    const status = shell.getByRole('status', { includeHidden: true });
    const results = shell.locator('[data-relationship-search-results]');
    await expect(results).toHaveAttribute('id', /.+/);
    await expect(search).toHaveAttribute('aria-controls', await results.getAttribute('id'));
    await expect(status).toBeEmpty();
    await search.fill('zzzzzzzzz-no-entity');
    await expect(status).toHaveText('No matching entities.');
    await search.fill('Askalia');
    const buttons = results.getByRole('button');
    await expect(buttons.first()).toBeVisible();
    await expect(status).toHaveText(`Search results: ${await buttons.count()}.`);
    await search.fill('');
    await expect(status).toBeEmpty();
    await search.fill('Askalia');
    await buttons.first().focus();
    await page.keyboard.press('Enter');
    if (mobile) {
      const inspector = root.getByRole('dialog', { name: 'Relationship details' });
      await expect(inspector).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(inspector).toBeHidden();
      await expect(trigger).toBeFocused();
      const focus = root.locator('[data-exploration-focus-toggle]');
      await expect(focus).toHaveAttribute('aria-pressed', 'false');
      await focus.click();
      await expect(page.locator('html')).toHaveAttribute('data-exploration-focus', '');
      await expect(focus).toHaveAttribute('aria-pressed', 'true');
      await expect(focus).toHaveAccessibleName(await root.getAttribute('data-focus-exit-label'));
      await focus.press('Space');
      await expect(page.locator('html')).not.toHaveAttribute('data-exploration-focus', '');
      await expect(focus).toHaveAttribute('aria-pressed', 'false');
    } else {
      await expect(search).toBeFocused();
      await search.fill('Askalia');
      await expect(status).toHaveText(/^Search results: \d+\.$/);
      await shell.getByRole('button', { name: 'Reset', exact: true }).click();
      await expect(search).toHaveValue('');
    }
    await expect(status).toBeEmpty();
  });
}

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(`Atlas search and reset honour ${reducedMotion} motion and restore inspector focus`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion });
    await useAtlasMarkerFixture(page);
    await page.goto(`${preview}/maps/harth-citadel/`);
    const root = page.locator('[data-atlas]');
    await expect(root).toHaveAttribute('data-atlas-ready', 'true');
    await page.evaluate(() => {
      const original = window.L.Map.prototype.setView;
      window.mapAnimationRequests = [];
      window.L.Map.prototype.setView = function (centre, zoom, options) {
        window.mapAnimationRequests.push(options?.animate);
        return original.call(this, centre, zoom, options);
      };
    });
    const trigger = root.getByRole('button', { name: 'Search map', exact: true });
    await trigger.click();
    const shell = root.locator('.atlas__mobile-search');
    const search = shell.getByRole('searchbox', { includeHidden: true });
    const status = shell.getByRole('status', { includeHidden: true });
    const results = shell.locator('[data-atlas-search-results]');
    await expect(results).toHaveAttribute('id', /.+/);
    await expect(search).toHaveAttribute('aria-controls', await results.getAttribute('id'));
    await search.fill('zzzzzzzzz-no-marker');
    await expect(status).toHaveText('No matching markers.');
    await search.fill('Review Harbour');
    await expect(status).toHaveText('Search results: 1.');
    await results.getByRole('button').focus();
    await page.keyboard.press('Enter');
    const inspector = root.getByRole('dialog', { name: 'Location details' });
    await expect(inspector).toBeVisible();
    await inspector.getByRole('button', { name: 'Close location details' }).click();
    await expect(trigger).toBeFocused();
    await expect(status).toBeEmpty();
    await trigger.click();
    await search.fill('Review Harbour');
    await expect(status).toHaveText('Search results: 1.');
    await root.getByRole('button', { name: 'Reset map view', exact: true }).click();
    await expect(status).toBeEmpty();
    await expect(search).toHaveValue('');
    expect(await page.evaluate(() => window.mapAnimationRequests)).toEqual([
      reducedMotion !== 'reduce', reducedMotion !== 'reduce',
    ]);
  });
}

test('network filters preserve the positions of entities while hiding unrelated edges', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/relationships/`);
  const root = page.locator('[data-relationship-explorer]');
  await expect(root).toHaveAttribute('data-relationship-ready', 'true');
  const toolbar = root.locator('.relationship-explorer__toolbar');
  const filter = toolbar.locator('[data-relationship-filter]');
  const layout = toolbar.locator('[data-relationship-layout]');
  const canvas = root.locator('[data-relationship-canvas]');
  const snapshot = () => canvas.evaluate((element) => {
    const cy = element._cyreg.cy;
    return {
      nodes: Object.fromEntries(cy.nodes(':visible').map((node) => [node.id(), node.position()])),
      edges: cy.edges(':visible').map((edge) => edge.data('type')),
    };
  });
  const before = await snapshot();
  const relation = before.edges.find((type) => before.edges.some((other) => other !== type));
  expect(relation).toBeTruthy();
  await filter.selectOption(relation);
  const filtered = await snapshot();
  expect(filtered.edges.length).toBeGreaterThan(0);
  expect(filtered.edges.length).toBeLessThan(before.edges.length);
  expect(filtered.edges.every((type) => type === relation)).toBe(true);
  for (const [id, position] of Object.entries(filtered.nodes)) {
    expect(position).toEqual(before.nodes[id]);
  }
  await filter.selectOption('');
  expect(await snapshot()).toEqual(before);

  // A layout calculated on a subset must restore a complete graph on clearing.
  await filter.selectOption(relation);
  await layout.selectOption('elk');
  await layout.selectOption('cose');
  await filter.selectOption('');
  const restored = await snapshot();
  expect(Object.keys(restored.nodes).sort()).toEqual(Object.keys(before.nodes).sort());
  expect(restored.edges).toEqual(before.edges);
  await toolbar.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(filter).toHaveValue('');
  await expect(layout).toHaveValue('cose');
});

test('relationship context follows hover, selection and keyboard navigation without rearranging nodes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.route('**/relationships/', async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace(
      /(<script[^>]*data-relationship-payload[^>]*>)([\s\S]*?)(<\/script>)/,
      (_, opening, json, closing) => {
        const payload = JSON.parse(json);
        const [first, second] = [...new Set(payload.edges.map((edge) => edge.type))];
        payload.nodes = ['A', 'B', 'C', 'D'].map((title) => ({ id: title, title: 'Review ' + title, type: 'faction' }));
        payload.edges = [
          { id: 'ab', source: 'A', target: 'B', label: 'Alliance', type: first, directed: true },
          { id: 'cd', source: 'C', target: 'D', label: 'Rivalry', type: second },
        ];
        return opening + JSON.stringify(payload) + closing;
      },
    );
    await route.fulfill({ response, body: html });
  });
  await page.goto(`${preview}/relationships/`);
  const root = page.locator('[data-relationship-explorer]');
  await expect(root).toHaveAttribute('data-relationship-ready', 'true');
  const canvas = root.locator('[data-relationship-canvas]');
  const toolbar = root.locator('.relationship-explorer__toolbar');
  const hint = root.locator('[data-relationship-preview]');
  const details = root.locator('[data-relationship-details]');
  const filter = toolbar.locator('[data-relationship-filter]');
  await canvas.scrollIntoViewIfNeeded();
  const point = (id) => canvas.evaluate((element, id) => {
    const item = element._cyreg.cy.$id(id);
    const position = item.isNode() ? item.renderedPosition() : item.renderedMidpoint();
    const rect = element.getBoundingClientRect();
    return { x: rect.left + position.x, y: rect.top + position.y };
  }, id);
  const snapshot = () => canvas.evaluate((element) => {
    const cy = element._cyreg.cy;
    return {
      active: cy.elements('.is-active').map((item) => item.id()).sort(),
      muted: cy.elements('.is-muted').map((item) => item.id()).sort(),
      context: cy.elements('.is-context').map((item) => item.id()).sort(),
      positions: Object.fromEntries(cy.nodes().map((node) => [node.id(), node.position()])),
    };
  });
  // Font arrival and ResizeObserver can refit the canvas between reading a
  // rendered position and moving the pointer. Recompute on each hover attempt.
  await page.evaluate(async () => { await document.fonts.ready; });
  const hoverTarget = async (id, label) => {
    let position;
    await expect(async () => {
      await page.mouse.move(1, 1);
      position = await point(id);
      await page.mouse.move(position.x, position.y);
      await expect(hint).toHaveText(label, { timeout: 750 });
      await expect(hint).toBeVisible({ timeout: 750 });
    }).toPass({ timeout: 5000 });
    return position;
  };
  const before = await snapshot();
  const a = await hoverTarget('A', 'Review A · Faction');
  await expect.poll(snapshot).toEqual({
    active: ['A'], context: ['A', 'B', 'ab'], muted: ['C', 'D', 'cd'], positions: before.positions,
  });
  await page.mouse.click(a.x, a.y);
  await expect(details.getByRole('heading')).toHaveText('Review A');
  await hoverTarget('cd', 'Rivalry: Review C ↔ Review D');
  await expect.poll(snapshot).toMatchObject({ active: ['cd'], context: ['C', 'D', 'cd'], positions: before.positions });
  await expect(details.getByRole('heading')).toHaveText('Review A');
  await page.mouse.move(1, 1);
  await expect(hint).toBeHidden();
  await expect.poll(snapshot).toMatchObject({ active: ['A'], positions: before.positions });
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect(hint).toHaveText('Review B · Faction');
  await expect(root.locator('[data-relationship-keyboard-status]')).toHaveText('Review B · Faction');
  await page.keyboard.press('Enter');
  await expect(details.getByRole('heading')).toHaveText('Review B');
  await page.keyboard.press('End');
  await expect(hint).toHaveText('Rivalry: Review C ↔ Review D');
  await page.keyboard.press('Enter');
  await expect(details.getByRole('heading')).toHaveText('Rivalry');
  await page.keyboard.press('Escape');
  await expect.poll(snapshot).toMatchObject({ active: [], context: [], muted: [], positions: before.positions });
  await expect(hint).toBeHidden();
  await toolbar.locator('[data-relationship-layout]').selectOption('elk');
  await expect(root).not.toHaveAttribute('data-relationship-layout-pending', 'true');
  await expect(toolbar.locator('[data-relationship-layout]')).toHaveValue('elk');
  await canvas.scrollIntoViewIfNeeded();
  const hierarchyNode = await hoverTarget('A', 'Review A · Faction');
  await page.mouse.click(hierarchyNode.x, hierarchyNode.y);
  const otherType = await canvas.evaluate((element) => element._cyreg.cy.$id('cd').data('type'));
  await filter.selectOption(otherType);
  await expect.poll(snapshot).toMatchObject({ active: [], context: [], muted: [] });
  await expect(hint).toBeHidden();
  await expect(details.getByRole('heading')).toHaveCount(0);
});
