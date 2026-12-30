import { test, expect } from '@playwright/test';
import { findVaultNoteRoute } from '../helpers/vault-note.mjs';

const okseDominionPath = await findVaultNoteRoute({
  title: 'Okse Dominion',
  type: 'faction',
  era: 'CITADEL',
});
const okseDominionUrl = new URL(okseDominionPath, 'http://127.0.0.1:4321').href;

const almostEqual = (left, right, tolerance = 1) => Math.abs(left - right) <= tolerance;

test.use({ viewport: { width: 1280, height: 900 } });

test('Lore is the default and Storyteller replaces the canonical article body without becoming a second route', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(okseDominionUrl, { waitUntil: 'networkidle' });

  const loreTab = page.getByRole('tab', { name: 'Lore' });
  const storytellerTab = page.getByRole('tab', { name: 'Storyteller' });
  const loreBody = page.locator('#codex-lore-panel');
  const storytellerPanel = page.locator('[data-codex-storyteller-panel]');
  const sidebar = page.locator('.right-sidebar-container');

  await expect(loreTab).toHaveAttribute('aria-selected', 'true');
  await expect(storytellerTab).toHaveAttribute('aria-selected', 'false');
  await expect(loreBody).toBeVisible();
  await expect(loreBody).toContainText('Iron roots, blood fruit.');
  await expect(loreBody.getByRole('heading', { name: 'Iron Roots', exact: true })).toBeVisible();
  await expect(loreBody.getByRole('heading', { name: 'Current agenda' })).toHaveCount(0);
  await expect(storytellerPanel).toBeHidden();
  await expect(sidebar).toBeVisible();
  await expect(sidebar.locator('.codex-unit-reference')).toHaveCount(0);
  await expect(sidebar.locator('.codex-sidebar-meta').getByText('Type', { exact: true })).toBeVisible();
  await expect(sidebar.locator('.codex-sidebar-meta').getByText('Era', { exact: true })).toBeVisible();

  const loreBounds = await loreBody.boundingBox();
  expect(loreBounds).not.toBeNull();
  await storytellerTab.click();
  const storyBounds = await storytellerPanel.boundingBox();
  const tabsBounds = await storytellerTab.locator('..').boundingBox();
  expect(storyBounds).not.toBeNull();
  expect(tabsBounds).not.toBeNull();
  expect(almostEqual(storyBounds.x, loreBounds.x)).toBe(true);
  expect(almostEqual(storyBounds.width, loreBounds.width)).toBe(true);
  expect(almostEqual(tabsBounds.width, storyBounds.width)).toBe(true);

  await expect(storytellerTab).toHaveAttribute('aria-selected', 'true');
  await expect(loreTab).toHaveAttribute('aria-selected', 'false');
  await expect(loreBody).toBeHidden();
  await expect(storytellerPanel).toBeVisible();
  await expect(storytellerPanel.getByRole('heading', { name: 'Storyteller View', exact: true })).toHaveCount(0);
  const firstSection = await storytellerPanel.getByRole('heading', { name: 'Recognisable presence', exact: true }).boundingBox();
  expect(firstSection).not.toBeNull();
  expect(firstSection.y - (tabsBounds.y + tabsBounds.height)).toBeLessThanOrEqual(32);
  expect(almostEqual(firstSection.x, storyBounds.x, 2)).toBe(true);
  await expect(storytellerPanel.getByRole('heading', { name: 'Recognisable presence' })).toBeVisible();
  await expect(storytellerPanel.getByRole('heading', { name: 'Current agenda' })).toBeVisible();
  await expect(storytellerPanel.getByRole('heading', { name: 'Resources and limits' })).toBeVisible();
  await expect(storytellerPanel.getByRole('heading', { name: 'Consequences of involvement' })).toBeVisible();
  await expect(sidebar).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-codex-article-view', 'storyteller');
  await expect(page).toHaveURL(okseDominionUrl);

  await loreTab.click();
  await expect(loreBody).toBeVisible();
  await expect(storytellerPanel).toBeHidden();
  await expect(sidebar).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-codex-article-view', 'lore');
});

test('Lore and Storyteller tabs support keyboard navigation', async ({ page }) => {
  await page.goto(okseDominionUrl, { waitUntil: 'networkidle' });

  const loreTab = page.getByRole('tab', { name: 'Lore' });
  const storytellerTab = page.getByRole('tab', { name: 'Storyteller' });

  await loreTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(storytellerTab).toBeFocused();
  await expect(storytellerTab).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('Home');
  await expect(loreTab).toBeFocused();
  await expect(loreTab).toHaveAttribute('aria-selected', 'true');
});

test('CITADEL presents anchored chronicle tabs on a deliberate era-coloured page edge', async ({ page }) => {
  await page.goto(okseDominionUrl, { waitUntil: 'networkidle' });

  const root = page.locator('[data-codex-view-root]');
  const loreTab = page.getByRole('tab', { name: 'Lore' });
  const storytellerTab = page.getByRole('tab', { name: 'Storyteller' });

  await expect(root).toHaveAttribute('data-era-style', 'e1');
  await page.waitForTimeout(180);

  const geometry = await page.evaluate(() => {
    const tabs = document.querySelector('.codex-article-view-tabs');
    const lore = document.querySelector('[data-codex-view-tab="lore"]');
    const storyteller = document.querySelector('[data-codex-view-tab="storyteller"]');
    if (!(tabs instanceof HTMLElement) || !(lore instanceof HTMLElement) || !(storyteller instanceof HTMLElement)) return null;
    const tabsRect = tabs.getBoundingClientRect();
    const loreRect = lore.getBoundingClientRect();
    const storytellerRect = storyteller.getBoundingClientRect();
    const rail = getComputedStyle(tabs, '::after');
    const shadow = getComputedStyle(tabs, '::before');
    const loreFace = getComputedStyle(lore, '::after');
    const storytellerFace = getComputedStyle(storyteller, '::after');
    return {
      railHeight: rail.height,
      railColor: rail.backgroundColor,
      railZ: Number(rail.zIndex),
      shadowZ: Number(shadow.zIndex),
      shadowMask: shadow.maskImage,
      loreZ: Number(getComputedStyle(lore).zIndex),
      storytellerZ: Number(getComputedStyle(storyteller).zIndex),
      loreClip: loreFace.clipPath,
      storytellerClip: storytellerFace.clipPath,
      loreFill: loreFace.backgroundColor,
      storytellerFill: storytellerFace.backgroundColor,
      loreShadow: getComputedStyle(lore).filter,
      storytellerShadow: getComputedStyle(storyteller).filter,
      overlap: loreRect.right - storytellerRect.left,
      edgeExtension: tabsRect.right - Math.max(loreRect.right, storytellerRect.right),
      loreTop: loreRect.top,
      storytellerTop: storytellerRect.top,
      loreBottom: loreRect.bottom,
      storytellerBottom: storytellerRect.bottom,
      loreHeight: loreRect.height,
      storytellerHeight: storytellerRect.height,
    };
  });

  expect(geometry).not.toBeNull();
  expect(geometry.railHeight).toBe('3px');
  expect(geometry.railColor).toBe(geometry.loreFill);
  expect(geometry.loreFill).not.toBe(geometry.storytellerFill);
  expect(geometry.railZ).toBeGreaterThan(geometry.loreZ);
  expect(geometry.loreZ).toBeGreaterThan(geometry.shadowZ);
  expect(geometry.shadowZ).toBeGreaterThan(geometry.storytellerZ);
  expect(geometry.shadowMask).toMatch(/linear-gradient/);
  expect(geometry.shadowMask).toContain('24px');
  expect(geometry.loreClip).not.toBe('none');
  expect(geometry.storytellerClip).not.toBe('none');
  expect(geometry.loreShadow).toContain('drop-shadow');
  expect(geometry.storytellerShadow).toContain('drop-shadow');
  expect(geometry.overlap).toBeGreaterThan(0);
  expect(geometry.edgeExtension).toBeGreaterThan(32);
  expect(almostEqual(geometry.loreBottom, geometry.storytellerBottom)).toBe(true);
  expect(geometry.loreHeight).toBeGreaterThan(geometry.storytellerHeight);
  expect(geometry.loreTop).toBeLessThan(geometry.storytellerTop);

  await storytellerTab.click();
  await expect(storytellerTab).toHaveAttribute('aria-selected', 'true');
  await expect(loreTab).toHaveAttribute('aria-selected', 'false');
  await page.waitForTimeout(180);

  const switched = await page.evaluate(() => {
    const lore = document.querySelector('[data-codex-view-tab="lore"]');
    const storyteller = document.querySelector('[data-codex-view-tab="storyteller"]');
    if (!(lore instanceof HTMLElement) || !(storyteller instanceof HTMLElement)) return null;
    const loreRect = lore.getBoundingClientRect();
    const storytellerRect = storyteller.getBoundingClientRect();
    const tabs = lore.parentElement;
    return {
      railColor: getComputedStyle(tabs, '::after').backgroundColor,
      railZ: Number(getComputedStyle(tabs, '::after').zIndex),
      shadowZ: Number(getComputedStyle(tabs, '::before').zIndex),
      loreZ: Number(getComputedStyle(lore).zIndex),
      storytellerZ: Number(getComputedStyle(storyteller).zIndex),
      storytellerFill: getComputedStyle(storyteller, '::after').backgroundColor,
      loreTop: loreRect.top,
      storytellerTop: storytellerRect.top,
      loreBottom: loreRect.bottom,
      storytellerBottom: storytellerRect.bottom,
      loreHeight: loreRect.height,
      storytellerHeight: storytellerRect.height,
    };
  });

  expect(switched).not.toBeNull();
  expect(switched.railColor).toBe(switched.storytellerFill);
  expect(switched.railZ).toBeGreaterThan(switched.storytellerZ);
  expect(switched.storytellerZ).toBeGreaterThan(switched.shadowZ);
  expect(switched.shadowZ).toBeGreaterThan(switched.loreZ);
  expect(almostEqual(switched.loreBottom, switched.storytellerBottom)).toBe(true);
  expect(switched.storytellerHeight).toBeGreaterThan(switched.loreHeight);
  expect(switched.storytellerTop).toBeLessThan(switched.loreTop);
});

test('UNIT reference card and Storyteller scales share the glossary definitions', async ({ page }) => {
  let route;
  try {
    route = await findVaultNoteRoute({ unit_id: 'TEST-UNIT-0001', status: 'published' });
  } catch (error) {
    if (process.env.CI || !String(error.message).startsWith('No Vault/Lore note matched')) throw error;
    test.skip(true, 'Stage tests/fixtures/unit-reference-test.md in the matching era Myrkildicary before building to run this check locally.');
    return;
  }
  await page.goto(new URL(route, 'http://127.0.0.1:4321').href);
  const card = page.getByRole('region', { name: 'Unit profile: Unit Reference Fixture' });
  const threat = card.locator('a[href="/glossary/#unit-threat-3"]');
  await expect(card).toBeVisible();
  const reference = page.locator('.codex-sidebar-body > .codex-sidebar-meta');
  for (const label of ['Type', 'Era', 'Species', 'Artwork', 'Artist']) {
    await expect(reference.getByText(label, { exact: true })).toHaveCount(0);
  }
  await expect(reference.getByText('Aliases', { exact: true })).toBeVisible();
  await expect(page.locator('.codex-sidebar-subsections').getByText('Natural host', { exact: true })).toBeVisible();
  await expect(card.locator('.codex-sidebar-art-caption')).toContainText('Elias Vail');
  await expect(card.locator('.codex-sidebar-image-link')).toHaveAttribute('href', /^\/attribution\//);
  await expect(threat).toHaveAttribute('href', '/glossary/#unit-threat-3');
  await expect(threat.locator('svg[data-pentadic="3"]')).toBeVisible();
  await expect(threat.getByText('Severe', { exact: true })).toBeVisible();
  await threat.hover();
  const tooltip = page.getByRole('tooltip', { includeHidden: true }).filter({ hasText: 'Beyond normal human parity' });
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await threat.focus();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');

  const guide = page.locator('[data-unit-reference-guide]');
  await expect(guide).toBeHidden();
  await page.getByRole('tab', { name: 'Storyteller' }).click();
  await expect(guide).toBeVisible();
  const referenceTabs = await page.locator('.codex-article-view-tabs').boundingBox();
  const referenceGuide = await guide.boundingBox();
  expect(referenceTabs).not.toBeNull();
  expect(referenceGuide).not.toBeNull();
  expect(referenceGuide.y - (referenceTabs.y + referenceTabs.height)).toBeLessThanOrEqual(24);
  const storyContent = page.locator('[data-codex-storyteller-content]');
  await expect(storyContent.getByRole('heading', { name: 'Storyteller View', exact: true })).toHaveCount(0);
  const referenceTable = await storyContent.getByRole('table').boundingBox();
  const afterTable = await storyContent.getByText('After the reference table.', { exact: true }).boundingBox();
  expect(referenceTable).not.toBeNull();
  expect(afterTable).not.toBeNull();
  expect(afterTable.y - (referenceTable.y + referenceTable.height)).toBeGreaterThanOrEqual(8);
  await expect(guide.locator('li[aria-current="true"]')).toHaveCount(4);
  await expect(guide.getByRole('list', { name: 'Physical scale levels' }).locator('[aria-current="true"]')).toHaveText('Human');
  await expect(guide.getByRole('list', { name: 'Threat levels' }).locator('[aria-current="true"]')).toContainText('Severe');
  await expect(guide.getByRole('list', { name: 'Threat levels' }).locator('[aria-current="true"] svg[data-pentadic="3"]')).toBeVisible();
  await expect(guide.getByRole('list', { name: 'Protection levels' }).locator('[aria-current="true"]')).toContainText('Light');
  await expect(guide.getByRole('list', { name: 'Mobility levels' }).locator('[aria-current="true"]')).toContainText('Standard');
  await expect(guide.getByText('Beyond normal human parity', { exact: false })).toBeHidden();
  await expect(guide.getByRole('heading', { name: 'Unit reference: Unit Reference Fixture' })).toHaveCount(0);

  // The decorative ruler fades away from the chosen level without fading its links.
  await page.mouse.move(1, 1);
  const ruler = guide.getByRole('list', { name: 'Threat levels' });
  const segments = ruler.locator('.unit-guide-tick');
  const strength = await segments.evaluateAll((items) => items.map((item) => Number(getComputedStyle(item).opacity)));
  expect(strength.slice(2, 5)).toEqual([1, 1, 1]);
  expect(strength[0]).toBeLessThan(strength[1]);
  expect(strength[1]).toBeLessThan(strength[2]);
  expect(strength[5]).toBeGreaterThan(strength[6]);
  expect(strength[6]).toBeGreaterThan(strength[7]);
  const distant = ruler.locator('a[href="/glossary/#unit-threat-10"]');
  await expect(distant).toContainText('Existential');
  await expect(distant).toHaveCSS('opacity', '1');
  await distant.focus();
  await expect(distant.locator('..').locator('.unit-guide-tick')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  const padding = await guide.locator('.unit-guide-row').first().evaluate((row) => parseFloat(getComputedStyle(row).paddingBlockStart));
  expect(padding).toBeLessThanOrEqual(4);
  await guide.getByText('All scale definitions', { exact: true }).click();
  await expect(guide.getByText('Threat 10: Existential', { exact: true })).toBeVisible();
  await expect(guide.getByText('Threat 3: Severe', { exact: true })).toBeVisible();
  await expect(guide.getByText('Threat 4: Severe', { exact: true })).toBeVisible();
  await expect(guide.getByText('Beyond normal human parity', { exact: false })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(card).toHaveCount(1);
  await expect(card).toBeVisible();
  await expect(card.locator('.codex-sidebar-art-caption')).toContainText('Elias Vail');
  await expect(threat.locator('svg[data-pentadic="3"]')).toBeVisible();
  await expect(page.locator('.codex-header-figure')).toBeHidden();
  await expect(card.locator('.codex-sidebar-image-link')).toHaveAttribute('href', /^\/attribution\//);
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('list', { name: 'Threat levels' })).toBeVisible();
  const labelsFit = await guide.locator('.unit-guide-scale li a').evaluateAll(links => links.every(link => {
    const cell = link.closest('li').getBoundingClientRect();
    const bounds = link.getBoundingClientRect();
    const title = [...link.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    if (!title) return false;
    const range = document.createRange();
    range.selectNodeContents(title);
    return range.getClientRects().length === 1 && bounds.width <= cell.width + 1;
  }));
  expect(labelsFit).toBe(true);
  await expect(ruler.locator('..')).toHaveCSS('overflow-x', 'auto');
  await guide.getByText('All scale definitions', { exact: true }).click();
  const guideBounds = await guide.boundingBox();
  const headingBounds = await page.locator('[data-codex-storyteller-content] p').filter({ hasText: 'After the reference table.' }).boundingBox();
  const cardBounds = await card.boundingBox();
  expect(guideBounds).not.toBeNull();
  expect(headingBounds).not.toBeNull();
  expect(cardBounds).not.toBeNull();
  expect(headingBounds.y).toBeGreaterThanOrEqual(guideBounds.y + guideBounds.height);
  expect(cardBounds.x).toBeGreaterThanOrEqual(0);
  expect(cardBounds.x + cardBounds.width).toBeLessThanOrEqual(391);
  expect(cardBounds.y + cardBounds.height).toBeLessThan(guideBounds.y);
  await page.getByRole('tab', { name: 'Lore' }).click();
  await expect(guide).toBeHidden();
  await expect(card).toBeVisible();

  // The reading lane and viewport must remain stable in either view. Long
  // ruler labels may scroll within their own row, never the document.
  const lore = page.locator('#codex-lore-panel');
  const story = page.locator('[data-codex-storyteller-panel]');
  for (const width of [320, 390, 480, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const loreBox = await lore.boundingBox();
    expect(loreBox).not.toBeNull();
    const loreWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(loreWidth).toBeLessThanOrEqual(1);
    await page.getByRole('tab', { name: 'Storyteller' }).click();
    const storyBox = await story.boundingBox();
    expect(storyBox).not.toBeNull();
    expect(almostEqual(storyBox.x, loreBox.x)).toBe(true);
    expect(almostEqual(storyBox.width, loreBox.width)).toBe(true);
    const storyWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(storyWidth, `Storyteller document overflow at ${width}px`).toBeLessThanOrEqual(1);
    const scroll = ruler.locator('..');
    await scroll.evaluate(element => { element.scrollLeft = element.scrollWidth; });
    const scrollState = await scroll.evaluate(element => ({
      localOffset: element.scrollLeft,
      pageOffset: window.scrollX,
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    if (width <= 480) expect(scrollState.localOffset).toBeGreaterThan(0);
    expect(scrollState.pageOffset).toBe(0);
    expect(scrollState.documentOverflow).toBeLessThanOrEqual(1);
    await scroll.evaluate(element => { element.scrollLeft = 0; });
    await page.getByRole('tab', { name: 'Lore' }).click();
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(card).toHaveCount(1);
  await expect(page.locator('.right-sidebar-container').getByRole('region', { name: 'Unit profile: Unit Reference Fixture' })).toBeVisible();
});
