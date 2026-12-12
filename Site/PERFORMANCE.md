# Runtime performance

Protect the main thread. Remove unnecessary work before moving it to another thread.

- Keep canonical content and navigation usable as HTML.
- Prefer native browser features and existing dependencies.
- Perform deterministic calculations during the build when practical.
- Defer optional work until the reader needs it. Do not hide content behind initialisation or animation.
- Profile expensive dynamic work before introducing a Web Worker.
- Preserve keyboard, touch, reduced-motion and no-JavaScript behaviour.
- Keep the existing build-time asset budgets.

## Baseline

Build the site, start the production preview on port 4321, then run:

```sh
cd Site
npm run build
npm run preview -- --host 127.0.0.1 --port 4321
```

In a second terminal:

```sh
cd Site
npx --no-install playwright test tests/browser/runtime-performance.spec.mjs --browser=chromium --workers=1 --reporter=line
```

The diagnostic runs each route in a fresh mobile-sized Chromium context with 4x CPU throttling. It blocks external requests and observes long tasks through 2.5 seconds after the load event. It prints the number of tasks, longest task and sum of task time above 50 ms. This sum is not Lighthouse Total Blocking Time. The observation window differs between routes and runs. The current browser check workflow includes this spec when it changes and in full scheduled checks.

Run isolated repeats before comparing revisions. Keep the browser version, machine and configuration consistent. Shared-runner measurements are diagnostic, not hard timing gates. The baseline does not measure interaction latency, network-constrained loading or real-device performance.

## Timeline CPU profile

Run this separate diagnostic against the same production preview:

```sh
cd Site
npx --no-install playwright test tests/browser/runtime-profile.spec.mjs --browser=chromium --workers=1 --reporter=line
```

The diagnostic collects Chromium CPU samples for timeline startup, a grouping change and an era change. It prints the top sampled functions and browser task, script, layout and style durations in milliseconds. These durations can overlap. Samples identify candidates for investigation, not exact function execution times. Bundled function names may be minified. The interaction windows include the browser action and an 800 ms settling period, so they are not INP measurements. Keep the CPU profile separate from the long-task baseline because profiling adds overhead.

## Lighthouse reports

When CI selects the runtime baseline spec, it also runs Lighthouse 13.8.0 against the six production-preview routes. This includes scheduled and full manual checks. CI uses its existing pinned Playwright Chromium image. The CLI uses mobile defaults and writes HTML and JSON reports to the `lighthouse-mobile` artifact for 14 days.

Lighthouse is a pinned CLI tool in the npm execution cache, not a site dependency. CI disables package lifecycle scripts for this invocation. Lighthouse scores do not gate merges. Audit failures appear in the step log. These local reports are not PageSpeed Insights results or field measurements.

## Follow-up

Use mobile Lighthouse and browser performance traces for the same routes. Measure graph filtering, timeline range changes, search opening and article previews. Compare before and after traces before adding timing gates. Investigate existing Rybbit Web Vitals collection before adding analytics instrumentation.

Field targets at the 75th percentile: LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1. Lab TBT target: at most 200 ms. These targets are not claims about current performance.
