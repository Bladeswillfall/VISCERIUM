import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:4321';

// CPU samples are diagnostic, not elapsed-time or INP measurements.
function topSamples(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node.callFrame]));
  const totals = new Map();
  for (const id of profile.samples ?? []) {
    const frame = nodes.get(id);
    if (!frame || frame.functionName === '(idle)') continue;
    const name = frame.functionName || '(anonymous)';
    const file = frame.url.replace(origin, '');
    const key = name + ' ' + file + ':' + (frame.lineNumber + 1);
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  return [...totals].sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([frame, samples]) => ({ frame, samples }));
}

test('profile global timeline startup and group and era changes', async ({ browser, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'Profiling uses the Chromium DevTools protocol');
  test.setTimeout(60_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  try {
    await context.route('**/*', (route) => new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort());
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await session.send('Profiler.enable');
    await session.send('Performance.enable');
    const metricNames = ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration'];
    const readMetrics = async () => Object.fromEntries(
      (await session.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]),
    );
    const measure = async (name, action) => {
      const before = await readMetrics();
      await session.send('Profiler.start');
      await action();
      const { profile } = await session.send('Profiler.stop');
      const after = await readMetrics();
      const metrics = Object.fromEntries(metricNames.map((key) => [
        key, Math.round((after[key] - before[key]) * 1000),
      ]));
      console.log('[runtime profile]', name, JSON.stringify(metrics));
      console.table(topSamples(profile));
      await testInfo.attach(name + '.cpuprofile', {
        body: JSON.stringify(profile),
        contentType: 'application/json',
      });
    };
    await measure('timeline-startup', async () => {
      const response = await page.goto(origin + '/timelines/super/', { waitUntil: 'load' });
      expect(response?.ok()).toBe(true);
      await expect(page.locator('[data-vc-island-mounted="true"]')).toBeVisible();
      await page.waitForTimeout(2500);
    });
    await measure('timeline-group-change', async () => {
      const control = page.locator('[data-vc-lane]');
      await control.selectOption('category');
      await expect(control).toHaveValue('category');
      await page.waitForTimeout(800);
    });
    await measure('timeline-era-change', async () => {
      await page.locator('[data-vc-era="smog"]').click();
      await expect(page.locator('[data-vc-canvas] .vis-item.vc-timeline-item').first()).toBeVisible();
      await page.waitForTimeout(800);
    });
  } finally {
    await context.close();
  }
});
