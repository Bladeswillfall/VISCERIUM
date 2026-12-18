import { test, expect } from '@playwright/test';

const preview = 'http://127.0.0.1:4321';
const loader = 'https://comments.viscerium.co.uk/web/embed.js';
const mockRemark42 = `
  window.__remarkCreates = window.__remarkCreates || 0;
  window.__remarkDestroys = window.__remarkDestroys || 0;
  window.__remarkGlobalDestroys = window.__remarkGlobalDestroys || 0;
  window.__remarkThemes = window.__remarkThemes || [];
  window.__remarkNodeMatches = false;
  window.REMARK42 = {
    createInstance(config) {
      window.__remarkCreates += 1;
      const root = document.querySelector('[data-remark42-root]');
      window.__remarkNodeMatches = config.node === root;
      if (root) root.textContent = 'Mock comments ready';
      return { destroy() { window.__remarkDestroys += 1; } };
    },
    changeTheme(theme) { window.__remarkThemes.push(theme); },
    destroy() { window.__remarkGlobalDestroys += 1; }
  };
  window.dispatchEvent(new Event('REMARK42::ready'));
`;

test('comments and webmentions sit below the complete article frame', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${preview}/degel-system/errack/`, { waitUntil: 'domcontentloaded' });

  const discussions = page.locator('.codex-discussions');
  const pageFrame = page.locator('.page');
  const pagination = page.locator('.codex-pagination .pagination-links');
  await expect(discussions).toBeVisible();
  await expect(discussions.getByRole('heading', { level: 1, name: 'Community' })).toBeVisible();
  await expect(discussions.getByRole('link', { name: 'Community guidelines' })).toHaveAttribute('href', '/community-guidelines/');
  await expect(discussions.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy/');
  await expect(discussions.locator('viscerium-comments')).toHaveCount(1);
  await expect(discussions.locator('.codex-webmentions')).toHaveCount(1);
  await expect(pagination).toHaveCount(1);
  await expect(discussions.locator('.pagination-links')).toHaveCount(0);

  const webmentionProvider = discussions.locator('.codex-webmentions__provider');
  await expect(webmentionProvider).toHaveAttribute('href', 'https://webmention.io/');
  await expect(webmentionProvider.locator('img')).toHaveAttribute('src', '/assets/services/webmention-io.webp');
  const providerIdleOpacity = await webmentionProvider.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity));
  expect(providerIdleOpacity).toBeLessThan(1);
  await webmentionProvider.hover();
  await expect.poll(() => webmentionProvider.evaluate((element) => Number.parseFloat(getComputedStyle(element).opacity))).toBeGreaterThan(providerIdleOpacity);

  await expect(page.locator('.codex-main-pane viscerium-comments')).toHaveCount(0);
  await expect(page.locator('.codex-main-pane .codex-webmentions')).toHaveCount(0);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
  });
  const darkDiscussionBackground = await discussions.evaluate((element) => getComputedStyle(element).backgroundColor);
  const darkPageBackground = await pageFrame.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(darkDiscussionBackground).not.toBe(darkPageBackground);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
  });
  const lightDiscussionBackground = await discussions.evaluate((element) => getComputedStyle(element).backgroundColor);
  const lightPageBackground = await pageFrame.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(lightDiscussionBackground).not.toBe(lightPageBackground);
  expect(lightDiscussionBackground).not.toBe(darkDiscussionBackground);

  const placement = await page.evaluate(() => {
    const frame = document.querySelector('.page');
    const pagination = document.querySelector('.codex-pagination');
    const discussion = document.querySelector('.codex-discussions');
    const footer = document.querySelector('.ion-codex-footer');
    const sidebar = document.querySelector('.right-sidebar-container');
    if (
      !(frame instanceof HTMLElement)
      || !(pagination instanceof HTMLElement)
      || !(discussion instanceof HTMLElement)
      || !(footer instanceof HTMLElement)
      || !(sidebar instanceof HTMLElement)
    ) return null;

    const paginationInsideFrame = frame.contains(pagination);
    const paginationPrecedesDiscussion = Boolean(
      pagination.compareDocumentPosition(discussion) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    const followsFrame = Boolean(
      frame.compareDocumentPosition(discussion) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    const precedesFooter = Boolean(
      discussion.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    const frameStyle = getComputedStyle(frame);
    const discussionStyle = getComputedStyle(discussion);

    return {
      paginationInsideFrame,
      paginationPrecedesDiscussion,
      followsFrame,
      precedesFooter,
      discussionWidth: discussion.getBoundingClientRect().width,
      viewportWidth: window.innerWidth,
      discussionTop: discussion.getBoundingClientRect().top,
      sidebarBottom: sidebar.getBoundingClientRect().bottom,
      frameBottomLeftRadius: Number.parseFloat(frameStyle.borderBottomLeftRadius),
      frameBottomRightRadius: Number.parseFloat(frameStyle.borderBottomRightRadius),
      discussionBottomLeftRadius: Number.parseFloat(discussionStyle.borderBottomLeftRadius),
      discussionBottomRightRadius: Number.parseFloat(discussionStyle.borderBottomRightRadius),
    };
  });

  expect(placement).not.toBeNull();
  expect(placement.paginationInsideFrame).toBe(true);
  expect(placement.paginationPrecedesDiscussion).toBe(true);
  expect(placement.followsFrame).toBe(true);
  expect(placement.precedesFooter).toBe(true);
  expect(Math.abs(placement.discussionWidth - placement.viewportWidth)).toBeLessThanOrEqual(2);
  expect(placement.discussionTop).toBeGreaterThanOrEqual(placement.sidebarBottom - 24);
  expect(placement.frameBottomLeftRadius).toBe(0);
  expect(placement.frameBottomRightRadius).toBe(0);
  expect(placement.discussionBottomLeftRadius).toBeGreaterThan(0);
  expect(placement.discussionBottomRightRadius).toBeGreaterThan(0);
});

test('comments load near the viewport and clean up when their page is replaced', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  let requests = 0;
  await page.route(loader, async (route) => {
    requests += 1;
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: mockRemark42 });
  });

  await page.goto(`${preview}/degel-system/errack/`, { waitUntil: 'domcontentloaded' });
  const comments = page.locator('viscerium-comments');
  await expect(comments.locator('[data-remark42-root]')).toHaveText('Comments loading…');
  await page.waitForTimeout(250);
  expect(requests).toBe(0);

  await comments.scrollIntoViewIfNeeded();
  await expect.poll(() => requests).toBe(1);
  await expect(comments.locator('[data-remark42-root]')).toHaveText('Mock comments ready');
  await expect.poll(() => page.evaluate(() => window.__remarkCreates)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__remarkNodeMatches)).toBe(true);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  });
  await expect.poll(() => page.evaluate(() => window.__remarkThemes.length)).toBeGreaterThan(0);

  await comments.evaluate((element) => element.remove());
  await expect.poll(() => page.evaluate(() => window.__remarkDestroys)).toBeGreaterThan(0);
});

test('comments load immediately when IntersectionObserver is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    delete window.IntersectionObserver;
  });
  let requests = 0;
  await page.route(loader, async (route) => {
    requests += 1;
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: mockRemark42 });
  });

  await page.goto(`${preview}/degel-system/errack/`, { waitUntil: 'domcontentloaded' });
  await expect.poll(() => requests).toBe(1);
  await expect(page.locator('[data-remark42-root]')).toHaveText('Mock comments ready');
  await expect.poll(() => page.evaluate(() => window.__remarkNodeMatches)).toBe(true);
});

test('a failed comments load reports the problem and a later page can retry', async ({ page }) => {
  let attempts = 0;
  await page.route(loader, async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.abort();
      return;
    }
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: mockRemark42 });
  });

  await page.goto(`${preview}/degel-system/errack/`, { waitUntil: 'domcontentloaded' });
  const comments = page.locator('viscerium-comments');
  await comments.scrollIntoViewIfNeeded();
  await expect(comments.locator('[data-remark42-root]')).toHaveText('Comments are temporarily unavailable.');

  await comments.evaluate((element) => {
    const replacement = element.cloneNode(true);
    element.replaceWith(replacement);
  });
  const nextComments = page.locator('viscerium-comments');
  await nextComments.scrollIntoViewIfNeeded();
  await expect.poll(() => attempts).toBe(2);
  await expect(nextComments.locator('[data-remark42-root]')).toHaveText('Mock comments ready');
  await expect.poll(() => page.evaluate(() => window.__remarkNodeMatches)).toBe(true);
});

test('Okse Dominion shows its attributed World Anvil archive without changing other articles', async ({ page }) => {
  await page.goto(`${preview}/eras/citadel/nations/okse-dominion/`, { waitUntil: 'domcontentloaded' });

  const archive = page.locator('.codex-archive');
  await expect(archive).toBeVisible();
  await expect(archive.getByRole('heading', { name: 'Earlier discussion' })).toBeVisible();
  await expect(archive.locator('li')).toHaveCount(3);
  await expect(archive.locator('li').nth(1)).toContainText('In reply to K.S. Bishoff');
  await expect(archive.locator('li').nth(0)).toContainText('Summary');
  await expect(archive.getByRole('link', { name: 'World Anvil (external website) (opens in a new tab)', exact: true }))
    .toHaveAttribute('href', 'https://www.worldanvil.com/');
  await expect(archive.getByRole('link', { name: /Original Okse Dominion article/ }))
    .toHaveAttribute('href', 'https://www.worldanvil.com/w/viscerium/a/okse-dominion-article');
  const archiveMark = archive.locator('.codex-archive__brand-link img');
  await expect(archiveMark).toHaveAttribute('src', '/assets/contributors/worldanvil-mark.svg');
  await archiveMark.scrollIntoViewIfNeeded();
  await expect.poll(() => archiveMark.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(archiveMark).toHaveJSProperty('complete', true);
  await expect(page.locator('.codex-webmentions')).toHaveCount(1);

  await page.emulateMedia({ media: 'print' });
  for (const theme of ['dark', 'light']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    const printColors = await archive.evaluate((element) => {
      const reference = document.createElement('span');
      reference.style.color = 'CanvasText';
      element.appendChild(reference);
      const expected = getComputedStyle(reference).color;
      reference.remove();
      const selectors = [
        '.codex-archive__heading h2',
        '.codex-archive__identity strong',
        '.codex-archive__original',
        '.codex-archive__byline strong',
        '.codex-archive time',
        '.codex-archive__summary-label',
        '.codex-archive__body',
        '.codex-archive__note',
      ];
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      const rgb = (color) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
      };
      return {
        expected: rgb(expected),
        actual: selectors.map((selector) => rgb(getComputedStyle(element.querySelector(selector)).color)),
      };
    });
    expect(printColors.actual).toEqual(Array(printColors.actual.length).fill(printColors.expected));
  }
  await page.emulateMedia({ media: 'screen' });

  await page.setViewportSize({ width: 390, height: 780 });
  const archiveSize = await archive.evaluate((element) => ({
    width: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(archiveSize.scrollWidth).toBeLessThanOrEqual(archiveSize.width + 1);

  await page.goto(`${preview}/degel-system/errack/`, { waitUntil: 'domcontentloaded' });
  const errackArchive = page.locator('.codex-archive');
  await expect(errackArchive).toBeVisible();
  await expect(errackArchive.locator('li')).toHaveCount(2);
  await expect(errackArchive.locator('li').nth(1)).toContainText('In reply to Dr Emily Vair-Turnbull');
  await expect(errackArchive.getByRole('link', { name: /Original Errack article/ }))
    .toHaveAttribute('href', 'https://www.worldanvil.com/w/viscerium/a/errack-location');

  await page.goto(`${preview}/myrkildicary/myrkild/`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.codex-archive')).toHaveCount(0);
});
