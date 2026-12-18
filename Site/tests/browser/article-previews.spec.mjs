import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const source = 'http://127.0.0.1:4321/the-wyrd/muld/';
const target = '/the-wyrd/resonance/';

test('a floating preview renders article content without moving the source article', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await link.scrollIntoViewIfNeeded();
  const before = await link.boundingBox();
  let articleRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === target && request.resourceType() === 'fetch') articleRequests++;
  });
  await link.hover();
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('The manipulation of matter through attunement to the Wyrdweave');
  const grip = preview.getByTitle('Drag to move');
  await expect(grip).toBeHidden();
  expect(articleRequests).toBe(0);
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
  expect(articleRequests).toBe(1);
  expect(await link.boundingBox()).toEqual(before);
  const pin = preview.getByRole('button', { name: 'Pin preview', exact: true });
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(grip).toBeVisible();
  const start = await grip.boundingBox();
  const rect = await preview.boundingBox();
  const direction = rect.x > 100 ? -60 : 60;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + direction, start.y + start.height / 2, { steps: 5 });
  await page.mouse.up();
  expect((await preview.boundingBox()).x).not.toBe(rect.x);
  await page.mouse.move(1, 1);
  await expect(preview).toBeVisible();
  await preview.getByRole('button', { name: 'Maximise' }).click();
  await expect(preview.getByRole('button', { name: 'Restore' })).toBeVisible();
  await expect(grip).toBeHidden();
  await expect(preview.getByRole('heading', { level: 1, name: 'Resonance' })).toBeVisible();
  await expect(preview.getByRole('complementary', { name: 'Article reference' })).toBeVisible();
  await expect(preview.getByRole('navigation', { name: 'On this page' })).toBeVisible();
  expect(articleRequests).toBe(1);
  await preview.getByRole('button', { name: 'Restore' }).click();
  await expect(preview.getByRole('button', { name: 'Maximise' })).toBeVisible();
  await expect(grip).toBeVisible();
  await expect(preview.getByRole('heading', { level: 1, name: 'Resonance' })).toBeHidden();
  await expect(preview.getByRole('complementary', { name: 'Article reference' })).toBeHidden();
  await preview.getByRole('button', { name: 'Maximise' }).click();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await page.mouse.move(1, 1);
  await link.hover();
  await expect(preview.getByRole('button', { name: 'Expand preview' })).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Restore' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/the-wyrd\/resonance\/$/);
});

test('explicit keyboard preview excludes executable and storyteller content', async ({ page }) => {
  await page.route('**' + target, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<div class="codex-editorial-article"><p>Public lore</p><a href="../muld/">Relative link</a><script>window.previewExecuted = true</script><img src="https://example.invalid/track.png"><!-- viscerium:storyteller:start --><p>Storyteller secret</p><!-- viscerium:storyteller:end --></div>',
  }));
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await expect(preview).toContainText('Public lore');
  await expect(preview).not.toContainText('Storyteller secret');
  await expect(preview.getByRole('link', { name: 'Relative link' })).toHaveAttribute('href', 'http://127.0.0.1:4321/the-wyrd/muld/');
  await expect(preview.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.previewExecuted)).toBeUndefined();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

for (const theme of ['light', 'dark']) {
  test(`preview controls and full-article link have readable contrast in ${theme} mode`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('starlight-theme', value), theme);
    await page.goto(source);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const preview = page.getByRole('dialog', { name: 'Resonance' });
    await expect(preview.getByRole('button', { name: 'Expand preview' })).toBeVisible();
    await preview.getByRole('button', { name: 'Expand preview' }).click();
    await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
    const result = await new AxeBuilder({ page })
      .include('.codex-preview-bar')
      .include('.codex-article-preview > footer')
      .withRules(['color-contrast', 'button-name', 'link-name'])
      .analyze();
    expect(result.violations).toEqual([]);
    await preview.getByRole('button', { name: 'Close article preview' }).click();
    await expect(preview).toBeHidden();
  });
}

test('readers can disable previews across reloads without disabling links', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await page.locator('[data-reader-settings-trigger]').click();
  await page.locator('label:has([data-reader-previews-toggle])').click();
  await page.getByRole('button', { name: 'Close reader settings', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true })).toHaveCount(0);
  await page.reload();
  await link.hover();
  await page.waitForTimeout(750);
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true })).toHaveCount(0);
  await link.click();
  await expect(page).toHaveURL(/\/the-wyrd\/resonance\/$/);
});

test('brief pointer movement does not open a preview', async ({ page }) => {
  await page.goto(source);
  const link = page.locator('.codex-editorial-article a[href="' + target + '"]').first();
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await link.hover();
  await page.mouse.move(1, 1);
  await page.waitForTimeout(750);
  await expect(page.getByRole('dialog', { name: 'Resonance' })).toBeHidden();
});

for (const [width, height] of [[120, 240], [240, 120]]) {
  test(`compact artwork adapts to ${width} by ${height} images`, async ({ page }) => {
    await page.route('**/article-previews.json', (route) => route.fulfill({ json: {
      [target]: { title: 'Resonance', description: 'Public lore', image: '/assets/images/preview-test.svg', imageAlt: 'Test artwork' },
    } }));
    await page.route('**/assets/images/preview-test.svg', (route) => route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="gray"/></svg>`,
    }));
    await page.goto(source);
    const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const preview = page.getByRole('dialog', { name: 'Resonance' });
    const image = preview.getByRole('img', { name: 'Test artwork' });
    const description = preview.getByText('Public lore', { exact: true });
    await expect(image).toBeVisible();
    await expect.poll(async () => {
      const art = await image.boundingBox();
      const copy = await description.boundingBox();
      return width < height ? art.x > copy.x : art.y + art.height <= copy.y;
    }).toBe(true);
  });
}

test('compact previews respect the sensitive artwork preference', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('viscerium-conceal-sensitive-media', 'true'));
  await page.route('**/article-previews.json', (route) => route.fulfill({ json: {
    [target]: { title: 'Resonance', description: 'Public lore', image: '/assets/images/preview-sensitive.svg', imageAlt: 'Test artwork' },
  } }));
  await page.route('**/assets/images/preview-sensitive.svg', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="240"><rect width="100%" height="100%" fill="gray"/></svg>',
  }));
  await page.goto(source);
  await page.evaluate(() => {
    document.querySelector('[data-sensitive-media-manifest]').content.textContent = JSON.stringify([
      { asset: 'preview-sensitive.svg', sensitive: true, warnings: ['disturbing-imagery'] },
    ]);
  });
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  const image = preview.getByRole('img', { name: 'Test artwork' });
  await expect(image).toHaveCSS('filter', /blur/);
  await preview.getByRole('button', { name: /Reveal image/ }).click();
  await expect(image).toHaveCSS('filter', 'none');
});


test('wrapped and direct preview headings do not overlap their paragraphs', async ({ page }) => {
  await page.route('**' + target, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<div class="codex-editorial-article"><p>Introduction</p><div class="sl-heading-wrapper level-h2"><h2>Warfare</h2></div><p>First paragraph beneath the section.</p><div class="sl-heading-wrapper level-h3"><h3>Environmental control</h3></div><p>First paragraph beneath the subsection.</p><h2>Utility</h2><p>First paragraph beneath a direct heading.</p></div>',
  }));
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await page.evaluate(() => document.fonts.ready);
  for (const [heading, paragraph] of [
    ['Warfare', 'First paragraph beneath the section.'],
    ['Environmental control', 'First paragraph beneath the subsection.'],
    ['Utility', 'First paragraph beneath a direct heading.'],
  ]) {
    const title = preview.getByRole('heading', { name: heading, exact: true });
    const prose = preview.getByText(paragraph, { exact: true });
    await expect(title).toBeVisible();
    const titleBottom = await title.evaluate((element) => {
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(element);
      return Math.max(element.getBoundingClientRect().bottom, range.getBoundingClientRect().bottom);
    });
    const paragraphTop = await prose.evaluate((element) => {
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().top;
    });
    expect(paragraphTop - titleBottom).toBeGreaterThanOrEqual(2);
  }
});

test('maximised reading mode reuses public artwork, references and local contents', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route('**' + target, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<figure class="codex-header-figure"><a href="/attribution/art/"><img src="/assets/images/reader-test.svg" alt="Header artwork"></a><figcaption>Artwork description</figcaption></figure><div class="codex-editorial-article"><p>Public lore</p><h2>First section</h2><p>' + 'Text for scrolling. '.repeat(450) + '</p><h2>Second section</h2><p>More lore</p></div><section class="codex-sidebar-card"><div class="codex-sidebar-artwork"><img src="/assets/images/reader-test.svg" alt="Duplicate artwork"><p>Artwork by Example Artist</p></div><div class="codex-sidebar-body"><h2>Resonance</h2><dl><dt>Maximum range</dt><dd>25 metres</dd></dl><script>window.previewExecuted = true</script></div></section><nav>Global navigation</nav>',
  }));
  await page.route('**/assets/images/reader-test.svg', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="100%" height="100%" fill="gray"/></svg>',
  }));
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await expect(preview.getByText('Public lore', { exact: true })).toBeVisible();
  await expect(preview.getByRole('img', { name: 'Header artwork' })).toBeHidden();
  await preview.getByRole('button', { name: 'Maximise' }).click();
  await expect(preview.getByRole('img', { name: 'Header artwork' })).toBeVisible();
  await expect(preview.getByRole('img', { name: 'Duplicate artwork' })).toHaveCount(0);
  await expect(preview.getByText('Artwork by Example Artist')).toBeVisible();
  await expect(preview.getByText('25 metres')).toBeVisible();
  await expect(preview.getByText('Global navigation')).toHaveCount(0);
  expect(await page.evaluate(() => window.previewExecuted)).toBeUndefined();
  const prose = preview.getByText('Public lore', { exact: true });
  const reference = preview.getByRole('complementary', { name: 'Article reference' });
  const proseBox = await prose.boundingBox();
  const referenceBox = await reference.boundingBox();
  expect(proseBox.width).toBeLessThan(1000);
  expect(referenceBox.x).toBeGreaterThanOrEqual(proseBox.x + proseBox.width);
  await preview.getByRole('navigation', { name: 'On this page' }).getByRole('button', { name: 'Second section' }).click();
  await expect(preview.getByRole('heading', { name: 'Second section' })).toBeFocused();
  await expect(page).toHaveURL(source);
  await preview.getByRole('button', { name: 'Restore' }).click();
  await expect(reference).toBeHidden();
  await expect(preview.getByRole('img', { name: 'Header artwork' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});


test('scroll masking follows reader overflow and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await page.goto(source);
  const trigger = page.getByRole('button', { name: 'Preview Resonance', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  const body = preview.getByRole('region', { name: 'Article content' });
  await expect(body).toHaveCSS('mask-image', 'none');
  await preview.getByRole('button', { name: 'Expand preview' }).click();
  await expect(preview.locator('.sl-markdown-content p').first()).toBeVisible();
  const supported = await page.evaluate(() => CSS.supports('animation-timeline: scroll(self)') &&
    CSS.supports('animation-range: 0 1rem') && CSS.supports('mask-image: linear-gradient(black, transparent)'));
  if (!supported) {
    await expect(body).toHaveCSS('mask-image', 'none');
    return;
  }
  const edgeFades = () => body.evaluate(element => {
    const style = getComputedStyle(element);
    return ['--vc-preview-fade-start', '--vc-preview-fade-end'].map(name => parseFloat(style.getPropertyValue(name)));
  });
  await expect.poll(async () => { const [start, end] = await edgeFades(); return start === 0 && end > 0; }).toBe(true);
  await body.evaluate(element => { element.scrollTop = 100; });
  await expect.poll(async () => { const [start, end] = await edgeFades(); return start > 0 && end > 0; }).toBe(true);
  await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect.poll(async () => { const [start, end] = await edgeFades(); return start > 0 && end === 0; }).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(body).toHaveCSS('mask-image', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await body.evaluate(element => { element.querySelector('.sl-markdown-content').replaceChildren('Short article'); });
  await expect(body).toHaveCSS('mask-image', 'none');
});


test('glossary article links preview the published destination and clamp long descriptions', async ({ page }) => {
  const description = 'An article description with enough words to wrap across many lines. '.repeat(20);
  await page.route('**/article-previews.json', (route) => route.fulfill({ json: {
    '/the-wyrd/muld/': { title: 'Muld', description },
  } }));
  await page.goto('http://127.0.0.1:4321/glossary/');
  const link = page.getByRole('link', { name: 'Read article: Muld' });
  await expect(page.getByRole('button', { name: 'Preview Muld', exact: true })).toBeAttached();
  await page.getByRole('button', { name: 'Preview Muld', exact: true }).focus();
  await page.keyboard.press('Enter');
  const preview = page.getByRole('dialog', { name: 'Muld' });
  await expect(preview).toBeVisible();
  const copy = preview.locator('.codex-preview-description');
  await expect(copy).toHaveText(description.trim());
  expect(await copy.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(preview.getByRole('button', { name: 'Expand preview' })).toBeVisible();
  await page.keyboard.press('Escape');
  await link.click();
  await expect(page).toHaveURL(/\/the-wyrd\/muld\/$/);
});

test('article cards navigate without spawning hover previews', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/');
  const card = page.locator('#recent-articles a.record').first();
  await expect(card).toBeAttached();
  const destination = await card.getAttribute('href');
  await expect(card.locator('.codex-article-preview-trigger')).toHaveCount(0);
  await card.hover();
  await page.waitForTimeout(750);
  await expect(page.locator('#codex-article-preview')).toBeHidden();
  await card.click();
  await expect(page).toHaveURL(new URL(destination, 'http://127.0.0.1:4321').href);
});

test('dynamically inserted lore links keep working preview controls and remove them when no longer eligible', async ({ page }) => {
  await page.goto(source);
  await expect(page.getByRole('button', { name: 'Preview Resonance', exact: true }).first()).toBeAttached();
  await page.locator('main').evaluate((main, href) => {
    const wrapper = document.createElement('p');
    wrapper.id = 'dynamic-preview-fixture';
    const link = document.createElement('a');
    link.href = href;
    const label = document.createElement('span');
    label.textContent = 'Dynamic lore reference';
    link.append(label);
    wrapper.append(link);
    main.append(wrapper);
  }, target);
  const wrapper = page.locator('#dynamic-preview-fixture');
  const button = wrapper.getByRole('button', { name: 'Preview Resonance' });
  await expect(button).toBeAttached();
  await wrapper.getByText('Dynamic lore reference').hover();
  const preview = page.getByRole('dialog', { name: 'Resonance' });
  await expect(preview).toBeVisible();
  await page.keyboard.press('Escape');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(preview).toBeVisible();
  await wrapper.getByRole('link').evaluate((link) => { link.href = location.pathname; });
  await expect(button).toHaveCount(0);
  await expect(preview).toBeHidden();
});
