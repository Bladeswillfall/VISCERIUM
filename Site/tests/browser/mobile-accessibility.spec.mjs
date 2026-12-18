import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('mobile header controls expose 44px targets and remain interactive', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'networkidle' });

  const searchButton = page.locator('[data-codex-header-search] button[data-open-modal]');
  const settingsButton = page.locator('[data-reader-settings-trigger]');
  const settingsPanel = page.locator('[data-reader-settings-panel]');

  for (const target of [searchButton, settingsButton]) {
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }

  await settingsButton.click();
  await expect(settingsPanel).toBeVisible();
  const pillControls = settingsPanel.locator('.reader-settings-switch').or(settingsButton);
  for (const control of await pillControls.all()) {
    const isPill = await control.evaluate((element) => {
      const { width, height } = element.getBoundingClientRect();
      const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
      return Math.min(width, height) > 0 && radius >= Math.min(width, height) / 2;
    });
    expect(isPill).toBe(true);
  }
  await settingsButton.click();
  await expect(settingsPanel).toBeHidden();

  await expect(searchButton).toBeEnabled();
  await searchButton.click();
  await expect(page.locator('#telescope-dialog')).toBeVisible();
});

test('settings trigger becomes the close control and restores focus', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });
  const trigger = page.getByRole('button', { name: 'Reader settings', exact: true });
  const panel = page.locator('[data-reader-settings-panel]');
  const cog = trigger.locator('.reader-settings-icon-open');
  const cross = trigger.locator('.reader-settings-icon-close');
  await expect(cog).toHaveCSS('opacity', '1');
  await expect(cross).toHaveCSS('opacity', '0');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const close = page.getByRole('button', { name: 'Close reader settings', exact: true });
  await expect(close).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('heading', { name: 'Reader settings' })).toBeFocused();
  await expect(close.locator('.reader-settings-icon-open')).toHaveCSS('opacity', '0');
  await expect(close.locator('.reader-settings-icon-close')).toHaveCSS('opacity', '1');
  await close.click();
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(cog).toHaveCSS('opacity', '1');
  await expect(cross).toHaveCSS('opacity', '0');
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('footer secondary copy remains readable at narrow viewport widths', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'networkidle' });
  const selectors = [
    '.footer-brand__notice',
    '.footer-wayfinder__links a',
    '.policy-link__title',
    '.policy-link__description',
  ];
  for (const selector of selectors) {
    const values = await page.locator(selector).evaluateAll((nodes) =>
      nodes.map((node) => Number.parseFloat(getComputedStyle(node).fontSize)));
    expect(values.length).toBeGreaterThan(0);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(12);
  }
});

test('article H2 has one Codex rule without a decorative notch', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/degel-system/errack/', { waitUntil: 'networkidle' });
  const heading = page.locator('.sl-markdown-content h2').first();
  await expect(heading).toBeVisible();
  const styles = await heading.evaluate((node) => ({
    before: getComputedStyle(node, '::before').content,
    after: getComputedStyle(node, '::after').content,
    fontFamily: getComputedStyle(node).fontFamily,
  }));
  expect(styles.before).toBe('none');
  expect(styles.after).not.toBe('none');
  expect(styles.fontFamily).toContain('Cinzel');
});

test('footer hides empty metadata but preserves article edit links', async ({ page }) => {
  const footerMeta = page.locator('.codex-site-footer > .meta.sl-flex');

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });

    for (const path of ['/maps/', '/index/', '/support/', '/404.html']) {
      await page.goto(`http://127.0.0.1:4321${path}`, { waitUntil: 'domcontentloaded' });
      await expect(footerMeta).toHaveCount(1);
      expect(await footerMeta.locator('*').count()).toBe(0);
      await expect(footerMeta).toBeHidden();
    }

    await page.goto('http://127.0.0.1:4321/degel-system/errack/', { waitUntil: 'domcontentloaded' });
    await expect(footerMeta).toBeVisible();
    await expect(footerMeta.locator('a.codex-edit-link')).toBeVisible();
  }
});

test('sidebar groups lore and keeps resources reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:4321/start-here/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  const sidebar = page.locator('.codex-sidebar-layout');
  await expect(sidebar).toBeVisible();

  const interyears = sidebar.locator('[data-sidebar-row="Eras"] [data-sidebar-row="Interyears"]');
  await expect(interyears.locator('a[href^="/events/interyears/"]').first()).toBeAttached();
  const statements = sidebar.locator('.codex-sidebar-articles [data-sidebar-row="Statements"]');
  await expect(statements.locator('a[href="/statements/human-authorship-and-ai/"]')).toHaveCount(1);
  await expect(sidebar.locator('.codex-sidebar-main').locator('a[href^="/policies/"], a[href="/index/"], a[href="/archive/"], a[href="/glossary/"]')).toHaveCount(0);
  const rootRows = sidebar.locator('.codex-sidebar-tree .top-level > li');
  const labels = await rootRows.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-sidebar-row')));
  expect(labels[0]).toBe('Start Here');
  expect(labels[labels.indexOf('Meta Content') - 1]).toBe('Calendar');
  await expect(rootRows.first().getByRole('link', { name: 'Start Here' })).toHaveAttribute('href', '/start-here/');
  const calendars = sidebar.locator('[data-sidebar-row="Calendar"]');
  await calendars.locator(':scope > details > summary').click();
  // The footer links to the overview. Expanded groups omit the Overview row.
  await expect(calendars.locator('[data-sidebar-row="Overview"]')).toHaveCount(0);
  await expect(calendars.locator('a[href="/calendar/okse/"]')).toBeVisible();

  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  const resources = page.getByRole('navigation', { name: 'Codex destinations' })
    .locator('.footer-wayfinder__group').filter({ has: page.getByRole('heading', { name: 'Resources', exact: true }) });
  for (const [path, title] of [['/start-here/', 'Start Here'], ['/calendar/', 'Calendar'], ['/index/', 'Index'], ['/archive/', 'The Archive'], ['/glossary/', 'Glossary']]) {
    const link = resources.getByRole('link', { name: title, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', path);
  }
  for (const path of ['/index/', '/archive/', '/glossary/', '/calendar/']) {
    const response = await page.goto(`http://127.0.0.1:4321${path}`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
  }
  await expect(page.locator('main a[href="/calendar/okse/"]').first()).toBeVisible();
});
