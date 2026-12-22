import { test, expect } from '@playwright/test';

const url = 'http://127.0.0.1:4321/glossary/';
test('glossary search filters terms and a fragment targets its definition', async ({ page }) => {
  await page.goto(url + '#muld');
  await expect(page.locator('#muld')).toBeVisible();
  const alphabet = page.getByRole('navigation', { name: 'Glossary alphabet' });
  await expect(alphabet.getByRole('link', { name: 'R', exact: true })).toBeVisible();
  await expect(alphabet.getByRole('link', { name: 'A', exact: true })).toHaveCount(0);
  const search = page.getByRole('searchbox', { name: 'Search terms' });
  await search.fill('solid matter');
  await expect(page.locator('#muld')).toBeVisible();
  await expect(page.locator('#resonance')).toBeHidden();
  await expect(alphabet.getByRole('link', { name: 'R', exact: true })).toBeHidden();
  await expect(alphabet.getByRole('link', { name: 'M', exact: true })).toBeVisible();
  await search.fill('not-a-codex-term');
  await expect(page.getByText('No matching terms.')).toBeVisible();
  await expect(alphabet.getByRole('link')).toHaveCount(0);
  await search.clear();
  await expect(page.locator('#resonance')).toBeVisible();
  await alphabet.getByRole('link', { name: 'R', exact: true }).click();
  await expect(page).toHaveURL(/#glossary-letter-R$/);
});

test('definitions and article links remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(url + '#muld');
    await expect(page.locator('#muld')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read article: Muld' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Glossary alphabet' }).getByRole('link', { name: 'H', exact: true }).click();
    await expect(page).toHaveURL(/#glossary-letter-H$/);
    await expect(page.locator('#hollowed')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('published Resonance article distinguishes article links and dictionary terms', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/the-wyrd/resonance/');
  const article = page.locator('.sl-markdown-content');
  const trigger = article.getByRole('link', { name: 'Resonants', exact: true });
  const tooltip = page.getByRole('tooltip', { includeHidden: true }).filter({ hasText: 'altering physical matter' });
  await expect(trigger).toHaveAttribute('href', '/glossary/#resonant');
  await expect(article.getByRole('link', { name: 'Muld', exact: true }).first()).toHaveAttribute('href', '/the-wyrd/muld/');
  await trigger.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('Resonant');
  await expect(tooltip).toContainText('noun');
  await expect(tooltip).toContainText('altering physical matter');
  const tooltipBox = await tooltip.boundingBox();
  await page.mouse.move(tooltipBox.x + tooltipBox.width / 2, tooltipBox.y + tooltipBox.height / 2, { steps: 20 });
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await trigger.focus();
  await expect(tooltip).toBeVisible();
  await expect(trigger).toHaveAccessibleDescription(/Resonant.*noun.*altering physical matter/s);
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(page).toHaveURL(/\/glossary\/#resonant$/);
  await expect(page.locator('[data-glossary-entry]').filter({ has: page.locator('#resonant') })).toContainText('altering physical matter');
});

test('Harth continent labels expose glossary definitions and pronunciation on hover and focus', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/degel-system/errack/');
  const article = page.locator('.sl-markdown-content');
  for (const [name, id] of [['Nareth', 'nareth'], ['Voldrith', 'voldrith'], ['Zambora', 'zambora'], ['Ossara', 'ossara'], ['Seravax', 'seravax']]) {
    const trigger = article.getByRole('link', { name, exact: true });
    await expect(trigger).toHaveAttribute('href', '/glossary/#' + id);
    await expect(article.getByRole('heading', { name, exact: true })).toHaveCount(0);
    await trigger.hover();
    const tooltip = page.getByRole('tooltip', { includeHidden: true }).filter({ hasText: name });
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
    await trigger.focus();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
  }
});
