import { test, expect } from '@playwright/test';
import siteConfig from '../../site.config.mjs';
import { analyticsHead } from '../../src/lib/analytics-head.mjs';

test.use({ viewport: { width: 390, height: 844 } });

test('Telescope loads only after search is requested', async ({ page }) => {
  const searchRequests = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/pages.json' || path === '/telescope-scope.json' || /\/_astro\/fuse\./.test(path)) {
      searchRequests.push(path);
    }
  });

  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'networkidle' });

  expect(searchRequests).toEqual([]);

  const searchButton = page.locator('[data-codex-header-search] button[data-open-modal]');
  const dialog = page.locator('#telescope-dialog');
  await expect(searchButton).toBeEnabled();
  await searchButton.click();
  await expect(dialog).toBeVisible();
  await expect.poll(() => searchRequests.includes('/pages.json')).toBe(true);
  await expect.poll(() => searchRequests.includes('/telescope-scope.json')).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('Control+K');
  await expect(dialog).toBeVisible();
});

test('Telescope keeps the first open request while its index is slow', async ({ page }) => {
  await page.route('**/pages.json', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2700));
    await route.continue();
  });

  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'domcontentloaded' });

  const searchButton = page.locator('[data-codex-header-search] button[data-open-modal]');
  const dialog = page.locator('#telescope-dialog');
  await expect(searchButton).toBeEnabled();
  await searchButton.click();
  await expect(dialog).toBeVisible({ timeout: 6000 });
});

test('mobile footer keeps readable text and full-size route targets in light mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-theme', 'light'));
  await page.goto('http://127.0.0.1:4321/', { waitUntil: 'networkidle' });

  const footer = page.locator('.ion-codex-footer');
  await expect(footer.locator('.footer-wayfinder__links a[href="/start-here/"]')).toHaveCount(1);

  const state = await footer.evaluate((element) => {
    const notice = element.querySelector('.footer-brand__notice');
    const description = element.querySelector('.policy-link__description');
    const routes = [...element.querySelectorAll('.footer-wayfinder__links a')];
    if (!(notice instanceof HTMLElement) || !(description instanceof HTMLElement)) {
      throw new Error('Missing footer text');
    }

    return {
      footerColor: getComputedStyle(element).color,
      noticeColor: getComputedStyle(notice).color,
      descriptionColor: getComputedStyle(description).color,
      routeRects: routes.map((route) => {
        const rect = route.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    };
  });

  expect(state.noticeColor).toBe(state.footerColor);
  expect(state.descriptionColor).toBe(state.footerColor);
  expect(state.routeRects.length).toBeGreaterThan(0);
  expect(state.routeRects.every(({ width, height }) => width >= 48 && height >= 48)).toBe(true);
});

test('footer pages render and mark external article links', async ({ page }) => {
  const routes = [
    ['/about/', 'About us'],
    ['/privacy/', 'Privacy'],
    ['/accessibility/', 'Accessibility'],
    ['/copyright/', 'Copyright & permissions'],
  ];

  for (const [path, title] of routes) {
    const response = await page.goto(`http://127.0.0.1:4321${path}`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-draft-footer-page]')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const links = page.locator('[data-draft-footer-page] a[href]');
    for (const link of await links.all()) {
      const href = await link.getAttribute('href');
      const url = new URL(href, siteConfig.site);
      const external = ['http:', 'https:'].includes(url.protocol)
        && url.origin !== new URL(siteConfig.site).origin;
      const mark = link.locator('.codex-external-mark');
      if (external) {
        await expect(mark, href).toHaveCount(1);
        await expect(mark, href).toBeVisible();
        await expect(mark, href).toHaveText('↗');
        await expect(mark, href).toHaveAttribute('aria-hidden', 'true');
        await expect(link, href).toContainText('(external website)');
      } else {
        await expect(mark, href).toHaveCount(0);
      }
    }
  }
});

test('privacy preference stops configured analytics across page loads and can be reversed', async ({ page }) => {
  const base = 'http://127.0.0.1:4321';
  const [head] = analyticsHead({
    rybbit: { enabled: true, host: 'https://analytics.example.test', siteId: 'test' },
    cloudflare: { enabled: true, token: '00000000000000000000000000000000' },
  });
  const requests = [];
  // Exercise the production loader with both providers configured, without sending real telemetry.
  await page.route('https://analytics.example.test/**', async (route) => {
    requests.push('rybbit');
    await route.fulfill({ contentType: 'application/javascript', body: '' });
  });
  await page.route('https://static.cloudflareinsights.com/**', async (route) => {
    requests.push('cloudflare');
    await route.fulfill({ contentType: 'application/javascript', body: '', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.route(base + '/**', async (route) => {
    if (!route.request().isNavigationRequest()) return route.continue();
    const response = await route.fetch();
    const html = (await response.text()).replace(/<script\b[^>]*id=["']usage-analytics-init["'][^>]*>[\s\S]*?<\/script>/, '');
    await route.fulfill({
      response,
      body: html.replace('</head>', '<script>' + head.content + '</script></head>'),
    });
  });

  await page.goto(base + '/', { waitUntil: 'load' });
  await expect.poll(() => [...new Set(requests)].sort()).toEqual(['cloudflare', 'rybbit']);
  const link = page.getByRole('link', { name: 'Analytics preferences', exact: true });
  await expect(link).toHaveAttribute('href', '/privacy/#analytics');
  await page.goto(base + '/privacy/#analytics', { waitUntil: 'load' });
  const toggle = page.getByRole('switch', { name: 'Usage analytics' });
  await expect(toggle).toBeChecked();
  requests.length = 0;
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), toggle.locator('..').click()]);
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('#analytics-preference-status')).toHaveText('Disabled');
  await page.goto(base + '/start-here/', { waitUntil: 'load' });
  await page.goto(base + '/privacy/#analytics', { waitUntil: 'load' });
  await expect(toggle).not.toBeChecked();
  expect(requests).toEqual([]);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), toggle.locator('..').click()]);
  await expect(toggle).toBeChecked();
  await expect.poll(() => [...new Set(requests)].sort()).toEqual(['cloudflare', 'rybbit']);
});
