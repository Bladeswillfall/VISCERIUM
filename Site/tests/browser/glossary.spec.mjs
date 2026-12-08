import { test, expect } from '@playwright/test';
import { markdownToHtml } from 'satteri';
import { glossaryVariablesPlugin } from '../../src/lib/glossary.mjs';

const url = 'http://127.0.0.1:4321/glossary/';
test('glossary search filters terms and a fragment targets its definition', async ({ page }) => {
  await page.goto(url + '#muld');
  await expect(page.locator('#muld')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search terms' });
  await search.fill('solid matter');
  await expect(page.locator('#muld')).toBeVisible();
  await expect(page.locator('#resonance')).toBeHidden();
  await search.fill('not-a-codex-term');
  await expect(page.getByText('No matching terms.')).toBeVisible();
  await search.clear();
  await expect(page.locator('#resonance')).toBeVisible();
});

test('definitions and article links remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(url + '#muld');
    await expect(page.locator('#muld')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read the Muld article' })).toBeVisible();
  } finally {
    await context.close();
  }
});

// Use the real Markdown transform on a page that already loads the shared runtime.
test('dictionary reference shows canonical headword, grammar and definition on hover and focus', async ({ page }) => {
  const { html } = await markdownToHtml('[the practice](var:muld)', { mdastPlugins: [glossaryVariablesPlugin()] });
  await page.goto('http://127.0.0.1:4321/eras/citadel/');
  const tooltip = page.getByRole('tooltip', { includeHidden: true });
  await expect(tooltip).toBeAttached();
  await page.evaluate((markup) => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = markup;
    wrapper.style.cssText = 'position:fixed;left:40%;top:60%;z-index:20';
    document.body.append(wrapper);
  }, html);
  const trigger = page.getByRole('link', { name: 'the practice', exact: true });
  await trigger.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('Muld');
  await expect(tooltip).toContainText('noun');
  await expect(tooltip).toContainText('solid matter');
  const tooltipBox = await tooltip.boundingBox();
  await page.mouse.move(tooltipBox.x + tooltipBox.width / 2, tooltipBox.y + tooltipBox.height / 2, { steps: 20 });
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await trigger.focus();
  await expect(tooltip).toBeVisible();
  await expect(trigger).toHaveAccessibleDescription(/Muld.*noun.*solid matter/s);
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(page).toHaveURL(/\/glossary\/#muld$/);
  await expect(page.locator('[data-glossary-entry]').filter({ has: page.locator('#muld') })).toContainText('noun');
});
