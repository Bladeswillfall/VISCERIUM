import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:4321';
const routes = [
  '/',
  '/the-wyrd/muld/',
  '/index/',
  '/relationships/',
  '/maps/errack-citadel/',
  '/timelines/super/',
];

// Diagnostic only: a shared runner is not a reliable absolute timing gate.
test('report mobile main-thread startup work across representative routes', async ({ browser, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'CPU throttling uses the Chromium DevTools protocol');
  test.setTimeout(120_000);
  const results = [];
  for (const route of routes) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    try {
      // Keep third-party services and network variability out of this local baseline.
      await context.route('**/*', (request) => new URL(request.request().url()).origin === origin
        ? request.continue()
        : request.abort());
      await context.addInitScript(() => {
        const tasks = [];
        const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries()));
        observer.observe({ type: 'longtask', buffered: true });
        window.__runtimeSnapshot = () => {
          tasks.push(...observer.takeRecords());
          return {
            observedMs: Math.round(performance.now()),
            longTasks: tasks.length,
            longestTaskMs: Math.round(Math.max(0, ...tasks.map((task) => task.duration))),
            excessTaskMs: Math.round(tasks.reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0)),
          };
        };
      });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const response = await page.goto(origin + route, { waitUntil: 'load', timeout: 15_000 });
      expect(response?.ok(), route).toBe(true);
      // Allow asynchronous startup work to finish, including deferred initialisers.
      await page.waitForTimeout(2500);
      const result = { route, ...await page.evaluate(() => window.__runtimeSnapshot()) };
      results.push(result);
    } finally {
      await context.close();
    }
  }
  console.table(results);
  await testInfo.attach('runtime-performance.json', {
    body: JSON.stringify({ cpuThrottle: 4, postLoadObservationMs: 2500, results }, null, 2),
    contentType: 'application/json',
  });
});
