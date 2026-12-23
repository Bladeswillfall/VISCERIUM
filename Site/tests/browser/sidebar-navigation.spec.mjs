import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1174, height: 900 } });

function sidebarState(element) {
  const ancestry = [];
  let current = element;
  while (current) {
    const style = getComputedStyle(current);
    const rect = current.getBoundingClientRect();
    ancestry.push({
      element: `${current.tagName.toLowerCase()}${current.id ? `#${current.id}` : ''}${current.className ? `.${String(current.className).trim().replaceAll(/\s+/g, '.')}` : ''}`,
      display: style.display,
      visibility: style.visibility,
      opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      position: style.position,
      transform: style.transform,
      width: rect.width,
      height: rect.height,
    });
    current = current.parentElement;
  }
  return ancestry;
}

async function expectSidebarOpen(sidebar) {
  await expect.poll(async () => sidebar.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.visibility === 'visible'
      && style.opacity === '1'
      && style.pointerEvents === 'auto'
      && rect.right > 200;
  })).toBe(true);
}

test('left navigation starts collapsed, can open, and resets closed on reload', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });

  const sidebar = page.locator('#starlight__sidebar');
  const showButton = page.getByRole('button', { name: 'Show sidebar' });

  await expect(showButton).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/codex-sidebar-collapsed/);
  expect(await sidebar.locator('a').count()).toBeGreaterThan(3);

  await expect.poll(async () => sidebar.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.visibility}:${style.opacity}:${style.pointerEvents}`;
  })).toBe('hidden:0:none');

  await showButton.click();
  const hideButton = page.getByRole('button', { name: 'Hide sidebar' });

  await expect(hideButton).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/codex-sidebar-collapsed/);
  await expectSidebarOpen(sidebar);

  const openAncestry = await sidebar.evaluate(sidebarState);
  expect(openAncestry[0]?.width).toBeGreaterThan(200);
  expect(openAncestry[0]?.height).toBeGreaterThan(200);
  expect(openAncestry.every((entry) => entry.display !== 'none')).toBe(true);
  expect(openAncestry.every((entry) => entry.visibility !== 'hidden')).toBe(true);
  expect(openAncestry[0]?.opacity).toBe('1');
  expect(openAncestry[0]?.pointerEvents).toBe('auto');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/codex-sidebar-collapsed/);
  await expect.poll(async () => sidebar.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.visibility}:${style.opacity}:${style.pointerEvents}`;
  })).toBe('hidden:0:none');
});

test('homepage loads without a reveal and keeps its desktop navigation closed initially', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'networkidle' });

  const sidebar = page.locator('#starlight__sidebar');
  const homeGateway = page.locator('.home-gateway');

  await expect(page.locator('.home-reveal')).toHaveCount(0);
  await expect(homeGateway).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show sidebar' })).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/codex-sidebar-collapsed/);
  expect(await sidebar.locator('a').count()).toBeGreaterThan(3);

  await expect.poll(async () => sidebar.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.visibility}:${style.opacity}:${style.pointerEvents}`;
  })).toBe('hidden:0:none');

  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Hide sidebar' })).toBeVisible();
  await expectSidebarOpen(sidebar);

  const geometry = await page.evaluate(() => {
    const sidebarRect = document.getElementById('starlight__sidebar')?.getBoundingClientRect();
    const homeRect = document.querySelector('.home-gateway')?.getBoundingClientRect();
    return {
      sidebarRight: sidebarRect?.right ?? 0,
      homeLeft: homeRect?.left ?? 0,
    };
  });

  expect(geometry.sidebarRight).toBeGreaterThan(200);
  expect(geometry.homeLeft).toBeGreaterThanOrEqual(geometry.sidebarRight - 1);
});

test('top ribbon owns flat, centred Telescope search and reader settings', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });

  const searchButton = page.locator('[data-codex-header-search] button[data-open-modal]');
  const telescopeButton = page.locator('.right-group telescope-search .telescope__trigger-btn');
  const settingsButton = page.locator('[data-reader-settings-trigger]');
  const settingsPanel = page.locator('[data-reader-settings-panel]');

  await expect(searchButton).toBeVisible();
  await expect(telescopeButton).toBeHidden();
  await expect(settingsButton).toBeVisible();
  await expect(page.locator('.codex-theme-control')).toHaveCount(0);
  await expect(page.locator('#starlight__sidebar starlight-theme-select')).toHaveCount(0);
  expect(await page.locator('#starlight__sidebar .codex-local-icon').count()).toBeGreaterThan(3);
  await expect(page.locator('.codex-header .social-icons')).toHaveCount(0);
  await expect(page.locator('.codex-header a[href*="github.com"]')).toHaveCount(0);

  const ribbon = await page.evaluate(() => {
    const header = document.querySelector('.codex-header');
    const search = document.querySelector('[data-codex-header-search] button[data-open-modal]');
    const settings = document.querySelector('[data-reader-settings-trigger]');

    if (!(header instanceof HTMLElement)
      || !(search instanceof HTMLElement)
      || !(settings instanceof HTMLElement)) {
      throw new Error('Missing Codex header controls');
    }

    const headerRect = header.getBoundingClientRect();
    const searchRect = search.getBoundingClientRect();
    const centerDelta = Math.abs(
      (searchRect.left + searchRect.width / 2) - (headerRect.left + headerRect.width / 2)
    );

    return {
      searchWidth: searchRect.width,
      centerDelta,
      backgroundImages: [search, settings]
        .map((element) => getComputedStyle(element).backgroundImage),
    };
  });

  expect(ribbon.searchWidth).toBeGreaterThan(200);
  expect(ribbon.centerDelta).toBeLessThan(2);
  expect(ribbon.backgroundImages).toEqual(['none', 'none']);

  const initialTheme = await page.locator('html').getAttribute('data-theme');
  const selectedTheme = initialTheme === 'dark' ? 'light' : 'dark';

  await settingsButton.click();
  await expect(settingsPanel).toBeVisible();
  await expect(page.locator('[data-reader-theme-option]')).toHaveCount(3);
  await page.locator(`.reader-theme-options label:has(input[value="${selectedTheme}"])`).click();
  await expect.poll(() => page.locator('html').getAttribute('data-theme')).toBe(selectedTheme);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('starlight-theme'))).toBe(selectedTheme);

  await settingsButton.click();
  await expect(settingsPanel).toBeHidden();

  await searchButton.click();
  await expect(page.locator('#telescope-dialog')).toBeVisible();
  await page.locator('#telescope-search-input').fill('timeline');
  await expect(page.locator('#telescope-results .telescope__result-item').first()).toBeVisible();
});

test('mobile On this page control only appears below the desktop breakpoint', async ({ page }) => {
  const mobileToc = page.locator('#starlight__on-this-page--mobile');

  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });
  const navigation = mobileToc.locator('xpath=ancestor::nav[1]');
  await expect(navigation).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(mobileToc).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(navigation).toBeHidden();
});

test('article TOC stays available between the sidebar and reference-rail breakpoints', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto('http://127.0.0.1:4321/degel-system/harth/', { waitUntil: 'networkidle' });
  await expect(page.locator('#starlight__on-this-page--mobile')).toBeVisible();

  await page.setViewportSize({ width: 1152, height: 900 });
  await expect(page.locator('#starlight__on-this-page--mobile')).toBeHidden();
});

test('desktop HTML sidebar remains usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4321/degel-system/harth/', { waitUntil: 'domcontentloaded' });
    const sidebar = page.locator('#starlight__sidebar');
    await expect(sidebar).toBeVisible();
    // The first DOM link is the hidden "Exit · All eras" action. Open
    // the native details group and verify a real destination instead.
    const firstGroup = sidebar.locator('.codex-sidebar-main > .sidebar-list > li > details').first();
    const summary = firstGroup.locator(':scope > summary');
    await expect(summary).toBeVisible();
    if (!(await firstGroup.evaluate((details) => details.open))) await summary.click();
    await expect(sidebar.locator('a[href="/maps/"]')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('desktop Codex grain texture is painted from the committed asset', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });

  const grain = await page.evaluate(() => {
    const styles = getComputedStyle(document.body, '::before');
    return {
      image: styles.backgroundImage,
      display: styles.display,
      opacity: Number.parseFloat(styles.opacity),
      pointerEvents: styles.pointerEvents,
    };
  });
  expect(grain.image).toContain('/assets/images/codex-noise-v2.webp');
  expect(grain.display).not.toBe('none');
  expect(grain.opacity).toBeGreaterThan(0);
  expect(grain.pointerEvents).toBe('none');
});

test('the mobile table of contents respects the breakpoint without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4321/degel-system/harth/');
    const toc = page.locator('#starlight__on-this-page--mobile');
    await expect(toc.locator('xpath=ancestor::nav[1]')).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(toc).toBeVisible();
  } finally {
    await context.close();
  }
});


test('sidebar groups the reader entry point, world content and site information in order', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  const sidebar = page.locator('#starlight__sidebar');
  const mainRows = sidebar.locator('.codex-sidebar-main > ul > li');
  expect((await mainRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-sidebar-row')))).slice(0, 8)).toEqual([
    'Start Here', 'Degel System', 'Eras', 'The Wyrd', 'Naranoricon', 'Myrkildicary', 'Calendar', 'Meta Content',
  ]);
  await expect(sidebar.locator('.codex-sidebar-main > ul > li[data-sidebar-row="Start Here"] > a')).toHaveAttribute('href', '/start-here/');
  const siteRows = sidebar.locator('.codex-sidebar-articles > ul > li');
  expect((await siteRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-sidebar-row')))).slice(0, 2)).toEqual(['Policies', 'Statements']);
  await expect(page.locator('.footer-wayfinder').getByRole('link', { name: 'Index', exact: true })).toHaveAttribute('href', '/index/');
  await expect(sidebar.locator('.codex-changelog-sidebar [data-sidebar-row="Releases"]')).toBeVisible();

  const calendar = sidebar.locator('.codex-sidebar-main > ul > li[data-sidebar-row="Calendar"]');
  await calendar.locator(':scope > details > summary').click();
  await expect(calendar.getByRole('link', { name: 'Okse Calendar', exact: true })).toHaveAttribute('href', '/calendar/okse/');
  const eras = sidebar.locator('.codex-sidebar-main > ul > li[data-sidebar-row="Eras"]');
  if (!(await eras.locator(':scope > details').evaluate((details) => details.open))) {
    await eras.locator(':scope > details > summary').click();
  }
  const interyearsRow = eras.locator('[data-sidebar-row="Interyears"]');
  const interyears = interyearsRow.locator(':scope > details > summary');
  await expect(interyears).toBeVisible();
  await interyears.click();
  const events = interyearsRow.locator(':scope > details > ul > li[data-sidebar-row="Events"]');
  await events.locator(':scope > details > summary').click();
  await expect(events.getByRole('link', { name: 'The Glass Doctrine', exact: true })).toBeVisible();
  await expect(events.getByRole('link', { name: 'The Glass Doctrine', exact: true })).toHaveAttribute('href', '/events/interyears/the-glass-doctrine/');
  const eraSize = await eras.locator('[data-era-sidebar-branch="CITADEL"] > details > summary .large').evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  const interyearsSize = await interyears.locator('.large').evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(interyearsSize).toBeLessThan(eraSize);
});

test('Interyears remains available in an active era and retains a mobile touch target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:4321/eras/citadel/', { waitUntil: 'networkidle' });
  await page.locator('.sidebar > .sl-menu-button').click();
  const sidebar = page.locator('#starlight__sidebar');
  await expect(sidebar.getByRole('link', { name: 'Start Here', exact: true })).toBeVisible();
  const interyears = sidebar.locator('[data-sidebar-row="Interyears"] > details > summary');
  await expect(interyears).toBeVisible();
  expect(await interyears.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await interyears.focus();
  await page.keyboard.press('Enter');
  const events = sidebar.locator('[data-sidebar-row="Interyears"] > details > ul > li[data-sidebar-row="Events"] > details > summary');
  await expect(events).toBeVisible();
  await events.focus();
  await page.keyboard.press('Enter');
  await expect(sidebar.getByRole('link', { name: 'The Glass Doctrine', exact: true })).toBeVisible();
});

test('Degel System sidebar uses astronomical icons', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/degel-system/harth/');
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  const sidebar = page.locator('#starlight__sidebar');
  const group = sidebar.locator('li[data-sidebar-row="Degel System"] > details');
  if (!(await group.evaluate((details) => details.open))) await group.locator(':scope > summary').click();
  for (const [slug, icon] of [["degel","star"],["crucibus","globe"],["harth","planet"],["eye-of-visi","moon"],["eye-of-vordr","moon"],["the-shards","orbit"]]) {
    const link = group.locator(`a[href="/degel-system/${slug}/"]`);
    await expect(link).toBeVisible();
    await expect(link.locator('.codex-local-icon')).toHaveAttribute('style', new RegExp('/icons/' + icon + '\\.svg'));
  }
});
