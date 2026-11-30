import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';

mkdirSync('timeline-browser-diagnostics', { recursive: true });

const preview = 'http://127.0.0.1:4321';
const readyStatus = 'Interactive graph ready. Use pointer or arrow keys to explore pages.';

async function installTheme(page, theme) {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((selectedTheme) => {
    localStorage.setItem('starlight-theme', selectedTheme);
  }, theme);
}

async function hoverConnectedNode(page, graph, canvas) {
  const point = await canvas.evaluate((element) => {
    const cy = element._cyreg?.cy;
    const node = cy?.nodes()
      .filter((candidate) => candidate.connectedEdges().length === 1)
      .first();
    if (!node?.length) return null;
    const position = node.renderedPosition();
    const bounds = element.getBoundingClientRect();
    return {
      x: bounds.left + position.x,
      y: bounds.top + position.y,
      id: node.id(),
    };
  });
  if (!point) return null;
  await page.mouse.move(point.x, point.y);
  await expect(graph).toHaveAttribute('data-world-graph-context', 'pointer');
  await expect(graph).toHaveAttribute('data-world-graph-active-id', point.id);
  return point;
}

async function emitSyntheticTouch(page, canvas, type, point, identifier = 91) {
  return canvas.evaluate((element, { type, point, identifier }) => {
    const target = element.querySelector('canvas') ?? element;
    const touch = {
      identifier,
      target,
      clientX: point.x,
      clientY: point.y,
      pageX: point.x + window.scrollX,
      pageY: point.y + window.scrollY,
      screenX: point.x,
      screenY: point.y,
      radiusX: 1,
      radiusY: 1,
      rotationAngle: 0,
      force: 1,
    };
    const event = new Event(type, { bubbles: true, cancelable: true });
    const active = type === 'touchend' || type === 'touchcancel' ? [] : [touch];
    Object.defineProperties(event, {
      touches: { value: active },
      targetTouches: { value: active },
      changedTouches: { value: [touch] },
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }, { type, point, identifier });
}

async function dispatchSyntheticWheel(page, canvas, deltaY, deltaMode) {
  const box = await canvas.boundingBox();
  if (!box) return false;
  return canvas.evaluate((element, { deltaY, deltaMode, x, y }) => {
    const target = element.querySelector('canvas') ?? element;
    const event = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY,
      deltaMode,
      clientX: x,
      clientY: y,
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }, {
    deltaY,
    deltaMode,
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  });
}

async function inspectGraph(page, viewport, theme) {
  await installTheme(page, theme);
  await page.setViewportSize(viewport);
  const pageErrors = [];
  const firstPartyFailures = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().startsWith(`${preview}/`)) {
      firstPartyFailures.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (request.url().startsWith(`${preview}/`)) firstPartyFailures.push(request.url());
  });

  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });

  const graph = page.locator('[data-world-graph]');
  const canvasHost = graph.locator('[data-world-graph-canvas]');
  const canvas = canvasHost.locator('canvas').first();
  const details = graph.locator('[data-world-graph-details]');
  const reset = graph.getByRole('button', { name: 'Reset view' });
  const alphabetical = graph.locator('.codex-alpha-index');

  await expect(graph).toHaveAttribute('data-world-graph-ready', 'true');
  await expect(canvasHost).toHaveAttribute('role', 'application');
  await expect(canvasHost).toHaveAttribute('aria-label', /Interactive graph/);
  await expect(canvasHost).toHaveAttribute('aria-busy', 'false');
  await expect(canvas).toBeVisible();
  await expect(reset).toBeEnabled();
  await expect(graph.locator('[data-world-graph-status]')).toHaveText(readyStatus);
  await expect(alphabetical).toBeVisible();
  await expect(alphabetical.locator('a')).not.toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

  const controlHeights = await Promise.all([
    reset.evaluate((element) => element.getBoundingClientRect().height),
    graph.getByLabel('View', { exact: true }).evaluate((element) => element.getBoundingClientRect().height),
  ]);
  expect(Math.min(...controlHeights)).toBeGreaterThanOrEqual(44);

  const graphData = await page.evaluate(async () => {
    const response = await fetch('/sitegraph/sitemap.json');
    return response.json();
  });
  expect(graphData.nodes.length).toBeGreaterThan(1);
  expect(graphData.nodes.every((node) => node.kind === 'page')).toBe(true);
  expect(graphData.edges.every((edge) => edge.kind === 'link')).toBe(true);
  expect(graphData.nodes.some((node) => String(node.id).startsWith('tag:'))).toBe(false);

  const entries = await alphabetical.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('href')).sort());
  expect(entries).toEqual(graphData.nodes.map((node) => node.href).sort());
  await alphabetical.locator('a').first().focus();
  await expect(alphabetical.locator('a').first()).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0));

  const colours = await graph.evaluate((element) => {
    const style = getComputedStyle(element);
    return ['--world-graph-canvas', '--world-graph-text', '--world-graph-node', '--world-graph-edge']
      .map((name) => style.getPropertyValue(name).trim());
  });
  expect(colours.every(Boolean)).toBe(true);
  expect(colours[0]).not.toBe(colours[1]);
  expect(colours[0]).not.toBe(colours[2]);

  const edgeContrast = await graph.evaluate((element) => {
    const style = getComputedStyle(element);
    const raster = document.createElement('canvas');
    raster.width = 2;
    raster.height = 1;
    const context = raster.getContext('2d');
    if (!context) return 0;

    const resolveColour = (name) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${name})`;
      element.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    context.fillStyle = resolveColour('--world-graph-canvas');
    context.fillRect(0, 0, 2, 1);
    context.globalAlpha = Number(style.getPropertyValue('--world-graph-edge-opacity'));
    context.fillStyle = resolveColour('--world-graph-edge');
    context.fillRect(1, 0, 1, 1);

    const pixels = context.getImageData(0, 0, 2, 1).data;
    const linear = (value) => {
      const channel = value / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    };
    const luminance = (offset) => (
      .2126 * linear(pixels[offset])
      + .7152 * linear(pixels[offset + 1])
      + .0722 * linear(pixels[offset + 2])
    );
    const background = luminance(0);
    const edge = luminance(4);
    return (Math.max(background, edge) + .05) / (Math.min(background, edge) + .05);
  });
  expect(edgeContrast).toBeGreaterThanOrEqual(3);

  await canvasHost.focus();
  await expect(graph).toHaveAttribute('data-world-graph-context', 'keyboard');
  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-world-graph-context', 'selected');
  await expect(details.getByRole('heading')).toBeVisible();
  await expect(details.locator('.index-era-marker').first()).toBeVisible();
  await expect(details.getByRole('link')).toHaveAttribute('href', /^\//);
  const eraNodes = await canvasHost.evaluate((element) => {
    const cy = element._cyreg.cy;
    const raster = document.createElement('canvas');
    raster.width = raster.height = 1;
    const context = raster.getContext('2d');
    const pixels = (value) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    return ['CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY'].map((era) => {
      const nodes = cy.nodes().filter((item) => item.data('eras')?.length === 1 && item.data('eras')[0] === era);
      const marker = element.closest('.world-graph').querySelector(`.world-graph__era-legend [data-era="${era.toLowerCase()}"]`);
      const expected = pixels(getComputedStyle(marker).backgroundColor);
      return {
        shape: nodes.first().style('shape'),
        matchesLegend: nodes.every((node) => pixels(node.style('background-color')).every((channel, index) => Math.abs(channel - expected[index]) <= 1)),
        visibleInContext: nodes.every((node) => Number(node.style('opacity')) >= .6),
      };
    });
  });
  expect(eraNodes).toEqual(['rectangle', 'triangle', 'diamond', 'ellipse'].map((shape) => ({
    shape, matchesLegend: true, visibleInContext: true,
  })));
  const labelSize = await canvasHost.evaluate((element) => {
    const node = element._cyreg.cy.nodes('.is-active').first();
    return Number.parseFloat(node.style('font-size')) / node.width();
  });
  expect(labelSize).toBeGreaterThan(1);
  await reset.click();
  await expect(details).toHaveText('Select a page to inspect it.');
  await expect(graph.locator('[data-world-graph-status]')).toHaveText(readyStatus);
  await expect(graph).not.toHaveAttribute('data-world-graph-active-id', /.+/);

  const geometry = await canvasHost.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const renderedCanvas = element.querySelector('canvas');
    const cy = element._cyreg?.cy;
    const nodes = cy?.nodes().toArray() ?? [];
    const radialLayout = (() => {
      const components = cy?.elements().components()
        .map((component) => component.nodes())
        .filter((componentNodes) => componentNodes.length)
        .sort((left, right) => right.length - left.length) ?? [];
      const core = components[0]?.length > 1 ? components.shift() : null;
      const orbit = components;
      if (!orbit.length) return { orbitCount: 0, orbitRadiusSpread: 0 };

      let centre;
      if (core) {
        const box = core.boundingBox();
        centre = { x: box.x1 + box.w / 2, y: box.y1 + box.h / 2 };
      } else {
        centre = orbit.reduce((sum, componentNodes) => {
          const box = componentNodes.boundingBox();
          return {
            x: sum.x + box.x1 + box.w / 2,
            y: sum.y + box.y1 + box.h / 2,
          };
        }, { x: 0, y: 0 });
        centre.x /= orbit.length;
        centre.y /= orbit.length;
      }

      const distances = orbit.map((componentNodes) => {
        const box = componentNodes.boundingBox();
        return Math.hypot(
          box.x1 + box.w / 2 - centre.x,
          box.y1 + box.h / 2 - centre.y,
        );
      });
      return {
        orbitCount: orbit.length,
        orbitRadiusSpread: Math.max(...distances) - Math.min(...distances),
      };
    })();
    let overlappingNodes = false;
    for (let left = 0; left < nodes.length && !overlappingNodes; left += 1) {
      for (let right = left + 1; right < nodes.length; right += 1) {
        const leftPosition = nodes[left].renderedPosition();
        const rightPosition = nodes[right].renderedPosition();
        const distance = Math.hypot(leftPosition.x - rightPosition.x, leftPosition.y - rightPosition.y);
        const minimumDistance = (nodes[left].renderedOuterWidth() + nodes[right].renderedOuterWidth()) / 2;
        if (distance < minimumDistance) {
          overlappingNodes = true;
          break;
        }
      }
    }
    return {
      width: rect.width,
      height: rect.height,
      bitmapWidth: renderedCanvas?.width ?? 0,
      bitmapHeight: renderedCanvas?.height ?? 0,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      overlappingNodes,
      ...radialLayout,
    };
  });
  expect(geometry.width).toBeGreaterThan(240);
  expect(geometry.height).toBeGreaterThan(180);
  expect(geometry.bitmapWidth).toBeGreaterThan(240);
  expect(geometry.bitmapHeight).toBeGreaterThan(180);
  expect(geometry.overflow).toBe(false);
  expect(geometry.overlappingNodes).toBe(false);
  if (geometry.orbitCount > 2) expect(geometry.orbitRadiusSpread).toBeLessThan(2);
  expect(pageErrors).toEqual([]);
  expect(firstPartyFailures).toEqual([]);

  await page.screenshot({
    path: `timeline-browser-diagnostics/world-graph-${theme}-${viewport.width}.png`,
    fullPage: true,
  });
}

test('World Graph works in the dark desktop layout', async ({ page }) => {
  await inspectGraph(page, { width: 1440, height: 1000 }, 'dark');
});

test('World Graph works in the light mobile layout', async ({ page }) => {
  await inspectGraph(page, { width: 390, height: 844 }, 'light');
});

test('World Graph leaves room for disconnected groups of different sizes', async ({ page }) => {
  const nodes = [];
  const edges = [];
  for (let group = 0; group < 27; group += 1) {
    const size = group === 0 ? 11 : group < 7 ? 6 : 1;
    for (let index = 0; index < size; index += 1) {
      const id = `${group}:${index}`;
      nodes.push({ id, title: id, kind: 'page', href: '/start-here/' });
      if (index) edges.push({ kind: 'link', source: `${group}:0`, target: id });
    }
  }
  await page.addInitScript(() => {
    let seed = 1;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  });
  await page.route('**/sitegraph/sitemap.json', (route) => route.fulfill({ json: { nodes, edges } }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/index/`);
  await expect(page.locator('[data-world-graph]')).toHaveAttribute('data-world-graph-ready', 'true');
  const overlaps = await page.locator('[data-world-graph-canvas]').evaluate((host) => {
    const groups = host._cyreg.cy.elements().components().map((component) => component.nodes().boundingBox());
    return groups.flatMap((left, index) => groups.slice(index + 1).filter((right) => (
      left.x1 < right.x2 && left.x2 > right.x1 && left.y1 < right.y2 && left.y2 > right.y1
    )));
  });
  expect(overlaps).toEqual([]);
});

test('World Graph restores Obsidian-like hover and keyboard exploration', async ({ page }) => {
  // Keep hit-target geometry independent of the changing Codex graph.
  await page.route('**/sitegraph/sitemap.json', (route) => route.fulfill({
    json: {
      nodes: [
        { id: 'start', title: 'Start Here', kind: 'page', href: '/start-here/' },
        { id: 'citadel', title: 'Citadel', kind: 'page', href: '/eras/citadel/' },
      ],
      edges: [{ kind: 'link', source: 'start', target: 'citadel' }],
    },
  }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });

  const graph = page.locator('[data-world-graph]');
  const canvasHost = graph.locator('[data-world-graph-canvas]');
  const details = graph.locator('[data-world-graph-details]');

  await expect(graph).toHaveAttribute('data-world-graph-ready', 'true');
  // Put both nodes at known positions and measure the pointer halo in CSS pixels.
  await canvasHost.evaluate((host) => {
    const cy = host._cyreg.cy;
    cy.getElementById('start').position({ x: 0, y: 0 });
    cy.getElementById('citadel').position({ x: 100, y: 0 });
    cy.zoom(1);
    cy.center(cy.getElementById('start'));
  });
  const hovered = await hoverConnectedNode(page, graph, canvasHost);
  expect(hovered).not.toBeNull();
  const centre = hovered;
  await page.mouse.move(centre.x, centre.y);
  await expect(graph).toHaveAttribute('data-world-graph-context', 'pointer');
  expect(Number(await graph.getAttribute('data-world-graph-neighbour-count'))).toBeGreaterThan(0);

  // Outside the visible 20px node, but inside its expanded pointer target.
  await page.mouse.move(centre.x - 20, centre.y);
  await expect(graph).toHaveAttribute('data-world-graph-context', 'pointer');
  await expect(graph).toHaveAttribute('data-world-graph-active-id', hovered.id);

  // Outside the expanded target, the pointer context must clear.
  await page.mouse.move(centre.x - 30, centre.y);
  await expect(graph).not.toHaveAttribute('data-world-graph-context', 'pointer');

  await page.mouse.move(2, 2);
  await expect(graph).not.toHaveAttribute('data-world-graph-context', 'pointer');

  await canvasHost.focus();
  await expect(graph).toHaveAttribute('data-world-graph-context', 'keyboard');
  await expect(details.getByRole('heading')).toBeVisible();
  const firstId = await graph.getAttribute('data-world-graph-active-id');

  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-world-graph-context', 'selected');
  await expect(graph).toHaveAttribute('data-world-graph-active-id', firstId);

  await page.keyboard.press('ArrowRight');
  await expect(graph).toHaveAttribute('data-world-graph-context', 'keyboard');
  const secondId = await graph.getAttribute('data-world-graph-active-id');
  expect(secondId).not.toBe(firstId);

  await page.mouse.move(2, 2);
  await expect(graph).toHaveAttribute('data-world-graph-context', 'keyboard');
  await expect(graph).toHaveAttribute('data-world-graph-active-id', secondId);

  await page.keyboard.press('Enter');
  await expect(graph).toHaveAttribute('data-world-graph-context', 'selected');
  await expect(details.getByRole('link')).toHaveAttribute('href', /^\//);

  await page.keyboard.press('Escape');
  await expect(details).toHaveText('Select a page to inspect it.');
  await expect(graph).not.toHaveAttribute('data-world-graph-active-id', /.+/);
});

test('World Graph expanded touch target selects a node without becoming background pan', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });

  const graph = page.locator('[data-world-graph]');
  const canvasHost = graph.locator('[data-world-graph-canvas]');
  await expect(graph).toHaveAttribute('data-world-graph-ready', 'true');

  // Measure the touch halo independently of the content-driven fit zoom.
  await canvasHost.evaluate((host) => {
    const cy = host._cyreg.cy;
    cy.zoom(1);
    cy.center(cy.nodes().filter((node) => node.connectedEdges().length === 1).first());
  });
  const hovered = await hoverConnectedNode(page, graph, canvasHost);
  expect(hovered).not.toBeNull();
  const centre = hovered;
  const candidates = [];
  for (let distance = 16; distance <= 26; distance += 1) {
    for (let direction = 0; direction < 16; direction += 1) {
      const angle = direction * Math.PI / 8;
      candidates.push({
        x: centre.x + Math.cos(angle) * distance,
        y: centre.y + Math.sin(angle) * distance,
      });
    }
  }

  let selectedThroughTouchHalo = false;
  for (const candidate of candidates) {
    await page.mouse.move(candidate.x, candidate.y);
    if (await graph.getAttribute('data-world-graph-active-id') === hovered.id) continue;

    const startPrevented = await emitSyntheticTouch(page, canvasHost, 'touchstart', candidate);
    const touchTargetedHoveredNode = (
      startPrevented
      && await graph.getAttribute('data-world-graph-context') === 'pointer'
      && await graph.getAttribute('data-world-graph-active-id') === hovered.id
    );

    if (!touchTargetedHoveredNode) {
      if (startPrevented) await emitSyntheticTouch(page, canvasHost, 'touchcancel', candidate);
      continue;
    }

    const endPrevented = await emitSyntheticTouch(page, canvasHost, 'touchend', candidate);
    if (
      endPrevented
      && await graph.getAttribute('data-world-graph-context') === 'selected'
      && await graph.getAttribute('data-world-graph-active-id') === hovered.id
    ) {
      selectedThroughTouchHalo = true;
      break;
    }
  }

  expect(selectedThroughTouchHalo).toBe(true);
});

test('World Graph wheel zoom is responsive, pointer-centred, and bounded', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });

  const graph = page.locator('[data-world-graph]');
  const canvasHost = graph.locator('[data-world-graph-canvas]');
  await expect(graph).toHaveAttribute('data-world-graph-ready', 'true');

  const hovered = await hoverConnectedNode(page, graph, canvasHost);
  expect(hovered).not.toBeNull();
  const centre = hovered;
  await page.mouse.move(centre.x, centre.y);
  await expect(graph).toHaveAttribute('data-world-graph-active-id', hovered.id);
  const initialZoom = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(initialZoom).toBeGreaterThan(0);

  await page.mouse.wheel(0, -120);
  await expect.poll(async () => Number(await graph.getAttribute('data-world-graph-zoom'))).toBeGreaterThan(initialZoom);
  const zoomedIn = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(zoomedIn / initialZoom).toBeLessThanOrEqual(1.22);
  await expect(graph).toHaveAttribute('data-world-graph-active-id', hovered.id);

  // Preserve the node's screen position when wheel-zooming over it.
  const anchored = await canvasHost.evaluate((element, id) => {
    const node = element._cyreg?.cy?.getElementById(id);
    if (!node?.length) return null;
    const position = node.renderedPosition();
    const bounds = element.getBoundingClientRect();
    return { x: bounds.left + position.x, y: bounds.top + position.y };
  }, hovered.id);
  expect(anchored).not.toBeNull();
  expect(Math.abs(anchored.x - hovered.x)).toBeLessThanOrEqual(8);
  expect(Math.abs(anchored.y - hovered.y)).toBeLessThanOrEqual(8);

  await page.mouse.wheel(0, -5_000);
  await expect.poll(async () => Number(await graph.getAttribute('data-world-graph-zoom'))).toBeGreaterThan(zoomedIn);
  const boundedZoomIn = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(boundedZoomIn / zoomedIn).toBeLessThanOrEqual(1.22);

  await page.mouse.wheel(0, 5_000);
  await expect.poll(async () => Number(await graph.getAttribute('data-world-graph-zoom'))).toBeLessThan(boundedZoomIn);
  const boundedZoomOut = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(boundedZoomOut / boundedZoomIn).toBeGreaterThanOrEqual(.82);

  const beforeLineMode = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(await dispatchSyntheticWheel(page, canvasHost, -3, 1)).toBe(true);
  const afterLineMode = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(afterLineMode).toBeGreaterThan(beforeLineMode);
  expect(afterLineMode / beforeLineMode).toBeLessThanOrEqual(1.22);

  const beforePageMode = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(await dispatchSyntheticWheel(page, canvasHost, 1, 2)).toBe(true);
  const afterPageMode = Number(await graph.getAttribute('data-world-graph-zoom'));
  expect(afterPageMode).toBeLessThan(beforePageMode);
  expect(afterPageMode / beforePageMode).toBeGreaterThanOrEqual(.82);
});

test('World Graph releases DOM listeners on a page swap and remounts once', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });
  const graph = page.locator('[data-world-graph]');
  const canvas = graph.locator('[data-world-graph-canvas]');
  await expect(graph).toHaveAttribute('data-world-graph-ready', 'true');

  for (let swap = 0; swap < 2; swap += 1) {
    await canvas.focus();
    await page.keyboard.press('Home');
    const firstId = await graph.getAttribute('data-world-graph-active-id');
    await page.evaluate(() => document.dispatchEvent(new Event('astro:before-swap')));
    await expect(canvas.locator('canvas')).toHaveCount(0);
    await canvas.dispatchEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    await expect(graph).toHaveAttribute('data-world-graph-active-id', firstId);
    expect(await dispatchSyntheticWheel(page, canvas, -120, 0)).toBe(false);

    await page.evaluate(() => document.dispatchEvent(new Event('astro:page-load')));
    await expect(canvas.locator('canvas').first()).toBeVisible();
    await canvas.dispatchEvent('keydown', { key: 'Home' });
    await expect(graph).toHaveAttribute('data-world-graph-active-id', firstId);
    await canvas.dispatchEvent('keydown', { key: 'ArrowRight' });
    await expect(graph).not.toHaveAttribute('data-world-graph-active-id', firstId);
    await graph.getByRole('button', { name: 'Reset view' }).click();
    await expect(graph.locator('[data-world-graph-status]')).toHaveText(readyStatus);
  }
  expect(errors).toEqual([]);
});

test('Index keeps alphabetical browsing when graph data fails', async ({ page }) => {
  await page.route('**/sitegraph/sitemap.json', (route) => route.abort());
  await page.goto(`${preview}/index/`, { waitUntil: 'domcontentloaded' });
  const graph = page.locator('[data-world-graph]');
  await expect(graph.locator('[data-world-graph-status]')).toHaveText(
    'The interactive graph is unavailable. Use the alphabetical index below.',
  );
  await expect(graph.locator('.codex-alpha-index a').first()).toBeVisible();
  await expect(graph.getByRole('button', { name: 'Reset view' })).toBeDisabled();
});

test('Index tree opens and closes branches directly and retains article navigation', async ({ page }) => {
  await page.goto(`${preview}/index/`);
  const graph = page.locator('[data-world-graph]');
  const canvas = graph.locator('[data-world-graph-canvas]');
  const mode = graph.getByLabel('View', { exact: true });
  await expect(mode).toBeEnabled();
  await mode.selectOption('tree');
  const tree = graph.locator('[data-world-graph-tree]');
  const eras = tree.locator('summary').filter({ hasText: /^Eras$/ });
  const citadel = tree.locator('summary').filter({ hasText: /^CITADEL$/ });
  const article = tree.getByRole('link', { name: 'Read CITADEL', exact: true });
  await expect(canvas).toBeHidden();
  await expect(citadel).toBeHidden();
  await eras.click();
  await expect(citadel).toBeVisible();
  await expect(citadel).toHaveCSS('text-wrap-mode', 'nowrap');
  await expect(citadel.locator('[data-era="citadel"]')).toBeVisible();
  await citadel.click();
  await expect(article).toBeVisible();
  await expect(article).toHaveAttribute('href', '/eras/citadel/');
  await expect(article.locator('[data-era="citadel"]')).toBeVisible();
  for (const row of [citadel, article]) {
    const marker = await row.locator('[data-era="citadel"]').boundingBox();
    const box = await row.boundingBox();
    expect(Math.abs(marker.y + marker.height / 2 - box.y)).toBeLessThanOrEqual(2);
    expect(marker.x - box.x).toBeLessThan(16);
  }
  const parentBox = await citadel.boundingBox();
  const articleBox = await article.boundingBox();
  expect(articleBox.x).toBeGreaterThan(parentBox.x + parentBox.width);
  // Expanded content determines height; only wide diagrams need internal scrolling.
  const height = await tree.evaluate((element) => ({ client: element.clientHeight, scroll: element.scrollHeight }));
  expect(height.scroll).toBeLessThanOrEqual(height.client + 1);
  await citadel.press('Enter');
  await expect(article).toBeHidden();
  await expect(citadel).toBeFocused();
  await eras.click();
  await expect(citadel).toBeHidden();
  await eras.click();
  await graph.getByRole('button', { name: 'Reset view' }).click();
  await expect(citadel).toBeHidden();
  await mode.selectOption('network');
  await expect(canvas).toBeVisible();
  await expect(graph.locator('[data-world-graph-status]')).toHaveText(readyStatus);
});

test('the former graph route redirects to the Index', async ({ page }) => {
  await page.goto(`${preview}/graph/`);
  await expect(page).toHaveURL(/\/index\/$/);
  await expect(page.locator('h1').filter({ hasText: /^Index$/ }).first()).toBeVisible();
});

test('alphabetical Index works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(`${preview}/index/`);
    const alphabetical = page.locator('.world-graph__index .codex-alpha-index');
    await expect(alphabetical.getByRole('link', { name: 'CITADEL', exact: true })).toHaveAttribute('href', '/eras/citadel/');
    await expect(alphabetical.getByRole('link', { name: 'CITADEL', exact: true })).toBeVisible();
    await expect(alphabetical.getByRole('link', { name: 'CITADEL', exact: true }).locator('[data-era="citadel"]')).toBeVisible();
    await expect(alphabetical.locator('.codex-alpha-index__description').first()).toHaveCSS('text-wrap-style', 'balance');
  } finally {
    await context.close();
  }
});
