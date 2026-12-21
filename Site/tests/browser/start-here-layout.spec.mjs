import { test, expect } from '@playwright/test';

const startHereUrl = 'http://127.0.0.1:4321/start-here/';

const almostEqual = (left, right, tolerance = 2) => Math.abs(left - right) <= tolerance;

test.use({ viewport: { width: 1280, height: 900 } });

test('Start Here owns the full editorial canvas without the ordinary article masthead or rail', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  const sidebarContainer = page.locator('.right-sidebar-container');
  const primer = page.locator('.start-here-primer');

  await expect(primer).toBeVisible();
  await expect(sidebarContainer).toBeHidden();
  await expect(page.locator('.content-panel > .sl-container > .codex-header-figure')).toBeHidden();
  await expect(page.locator('.content-panel > .sl-container > h1#_top')).toBeHidden();
  await expect(page.locator('.content-panel > .sl-container > .codex-breadcrumbs')).toBeHidden();

  const geometry = await page.evaluate(() => {
    const twoColumn = document.querySelector('.codex-two-column-content');
    const mainPane = document.querySelector('.codex-main-pane');
    const main = document.querySelector('.codex-main-pane > main');
    const primerElement = document.querySelector('.start-here-primer');
    const hero = document.querySelector('.start-hero');
    if (
      !(twoColumn instanceof HTMLElement)
      || !(mainPane instanceof HTMLElement)
      || !(main instanceof HTMLElement)
      || !(primerElement instanceof HTMLElement)
      || !(hero instanceof HTMLElement)
    ) return null;

    const rect = (element) => element.getBoundingClientRect();
    const twoColumnRect = rect(twoColumn);
    const mainPaneRect = rect(mainPane);
    const mainRect = rect(main);
    const primerRect = rect(primerElement);
    const heroRect = rect(hero);

    return {
      twoColumnWidth: twoColumnRect.width,
      mainPaneWidth: mainPaneRect.width,
      mainWidth: mainRect.width,
      primerWidth: primerRect.width,
      heroWidth: heroRect.width,
      heroTopDelta: heroRect.top - mainRect.top,
      rightEdgeGap: twoColumnRect.right - primerRect.right,
      gridTemplateColumns: getComputedStyle(mainPane).gridTemplateColumns,
    };
  });

  expect(geometry).not.toBeNull();
  expect(almostEqual(geometry.mainPaneWidth, geometry.twoColumnWidth)).toBe(true);
  expect(almostEqual(geometry.mainWidth, geometry.mainPaneWidth)).toBe(true);
  expect(almostEqual(geometry.primerWidth, geometry.mainWidth)).toBe(true);
  expect(almostEqual(geometry.heroWidth, geometry.primerWidth)).toBe(true);
  expect(Math.abs(geometry.heroTopDelta)).toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.rightEdgeGap)).toBeLessThanOrEqual(2);
  expect(geometry.gridTemplateColumns.split(' ').length).toBe(1);
});

test('Errack artwork breaks out of its grid column without creating page overflow', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  const geometry = await page.evaluate(() => {
    const intro = document.querySelector('.start-intro');
    const grid = document.querySelector('.start-intro__grid');
    const figure = document.querySelector('.start-intro__image');
    if (!(intro instanceof HTMLElement) || !(grid instanceof HTMLElement) || !(figure instanceof HTMLElement)) return null;

    const introRect = intro.getBoundingClientRect();
    const gridRect = grid.getBoundingClientRect();
    const figureRect = figure.getBoundingClientRect();

    return {
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      gridWidth: gridRect.width,
      figureWidth: figureRect.width,
      gridRight: gridRect.right,
      figureRight: figureRect.right,
      introTop: introRect.top,
      introBottom: introRect.bottom,
      figureTop: figureRect.top,
      figureBottom: figureRect.bottom,
    };
  });

  expect(geometry).not.toBeNull();
  expect(geometry.pageOverflow).toBe(false);
  expect(geometry.figureWidth).toBeGreaterThan(geometry.gridWidth * .55);
  expect(geometry.figureRight).toBeGreaterThan(geometry.gridRight);
  expect(geometry.figureTop).toBeLessThan(geometry.introTop - 80);
  expect(geometry.figureBottom).toBeGreaterThan(geometry.introBottom);
});

test('CITADEL faction artwork stays editorial-sized on wide screens', async ({ page }) => {
  await page.goto(`${startHereUrl}?era=citadel`, { waitUntil: 'domcontentloaded' });

  const figure = page.locator('[data-era-panel="citadel"] .start-powers__visual');
  await expect(figure).toBeVisible();

  const width = await figure.evaluate((element) => element.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(740);
});

test('Start Here keeps its editorial heading hierarchy inside the Markdown shell', async ({ page }) => {
  await page.goto(`${startHereUrl}?era=citadel`, { waitUntil: 'domcontentloaded' });

  const sizes = await page.evaluate(() => ({
    intro: Number.parseFloat(getComputedStyle(document.querySelector('.start-intro h2')).fontSize),
    chapter: Number.parseFloat(getComputedStyle(document.querySelector('[data-era-panel="citadel"] .start-focus h2')).fontSize),
    showcase: Number.parseFloat(getComputedStyle(document.querySelector('[data-era-panel="citadel"] .start-showcase .start-section-head h2')).fontSize),
    faction: Number.parseFloat(getComputedStyle(document.querySelector('[data-era-panel="citadel"] .start-power h3')).fontSize),
    route: Number.parseFloat(getComputedStyle(document.querySelector('[data-era-panel="citadel"] .start-reading__head h2')).fontSize),
  }));

  expect(sizes.intro).toBeGreaterThan(40);
  expect(sizes.chapter).toBeGreaterThan(64);
  expect(sizes.showcase).toBeGreaterThan(48);
  expect(sizes.faction).toBeGreaterThan(20);
  expect(sizes.route).toBeGreaterThan(48);
});

test('hero uses the existing VISCERIUM banner as the page signature', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  const hero = page.locator('.start-hero');
  await expect(hero).toBeVisible();

  const backgroundImage = await hero.evaluate((element) => getComputedStyle(element, '::before').backgroundImage);
  expect(backgroundImage).toContain('/assets/images/viscerium-banner.webp');

  const credit = hero.getByRole('link', { name: 'Banner artwork credit' });
  await expect(credit).toHaveAttribute('href', '/attribution/images/viscerium-banner-webp/');
  await credit.click({ trial: true });
});

test('era chooser reuses the published Start Here map assets', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  const choices = page.locator('[data-era-choice]');
  await expect(choices).toHaveCount(4);

  const expected = [
    ['citadel', 'CITADEL'],
    ['smog', 'SMOG'],
    ['nearsight', 'NEARSIGHT'],
  ];

  for (const [era, assetName] of expected) {
    const image = page.locator(`[data-era-choice="${era}"] .start-era-choice__visual img`);
    await expect(image).toHaveAttribute('src', `/assets/maps/variants/Errack-${assetName}-960.webp`);
    await expect(image).toHaveAttribute('srcset', new RegExp(`Errack-${assetName}-480\\.webp 480w.*Errack-${assetName}-1600\\.webp 1600w`));
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
  }

  await expect(page.locator('[data-era-choice="entropy"] .start-map-mark')).toHaveCount(1);
});

test('era carousel supports direct manipulation and era deselection', async ({ page }) => {
  await page.goto(startHereUrl);
  const carousel = page.locator('.start-era-grid');
  const citadel = page.getByRole('button', { name: /CITADEL/ });
  const smog = page.getByRole('button', { name: /SMOG/ });

  await expect(citadel.locator('.start-era-choice__choose')).toBeVisible();
  await expect(citadel).toHaveAttribute('aria-controls', 'start-era-panel-citadel');

  await expect.poll(async () => {
    const [carouselBox, cardBox] = await Promise.all([carousel.boundingBox(), citadel.boundingBox()]);
    if (!carouselBox || !cardBox) return Infinity;
    return cardBox.x - carouselBox.x;
  }).toBeLessThan(40);

  const endVisibility = await carousel.evaluate((element) => {
    element.scrollLeft = element.scrollWidth - element.clientWidth;
    const stage = element.getBoundingClientRect();
    const first = element.querySelector('[data-era-choice="citadel"]').getBoundingClientRect();
    const last = element.querySelector('[data-era-choice="entropy"]').getBoundingClientRect();
    const visibleWidth = (rect) => Math.max(0, Math.min(rect.right, stage.right) - Math.max(rect.left, stage.left));
    return {
      citadelVisible: visibleWidth(first),
      entropyVisible: visibleWidth(last),
      entropyCentreOffset:
        element.querySelector('[data-era-choice="entropy"]').offsetLeft
        + element.querySelector('[data-era-choice="entropy"]').offsetWidth / 2
        - element.scrollLeft - element.clientWidth / 2,
    };
  });
  expect(endVisibility.entropyVisible).toBeGreaterThan(120);
  expect(endVisibility.entropyCentreOffset).toBeLessThanOrEqual(0);
  expect(endVisibility.entropyCentreOffset).toBeGreaterThan(-40);
  await carousel.evaluate((element) => { element.scrollLeft = 0; });

  await carousel.scrollIntoViewIfNeeded();

  const before = await carousel.evaluate((element) => element.scrollLeft);
  const cardBox = await citadel.boundingBox();
  expect(cardBox).not.toBeNull();
  await page.mouse.move(cardBox.x + cardBox.width * .7, cardBox.y + cardBox.height * .5);
  await page.mouse.down();
  await page.mouse.move(cardBox.x + cardBox.width * .15, cardBox.y + cardBox.height * .5, { steps: 8 });
  await page.mouse.up();

  await expect.poll(() => carousel.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before + 60);

  const afterDrag = await carousel.evaluate((element) => element.scrollLeft);
  expect(afterDrag).toBeGreaterThan(before + 60);

  await carousel.evaluate((element) => {
    element.scrollLeft = 0;
    element.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: 180,
    }));
  });
  await expect.poll(() => carousel.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  const transforms = await page.locator('[data-era-choice]').evaluateAll((items) =>
    items.map((item) => getComputedStyle(item).transform),
  );
  expect(new Set(transforms).size).toBeGreaterThan(1);

  await smog.click();
  await expect(smog.locator('.start-era-choice__selected')).toHaveText('Deselect');
  await expect(page.locator('[data-era-panel="smog"]')).toBeVisible();

  await smog.click();
  await expect(page.locator('[data-era-choice][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-era-panel]:visible')).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]era=/);
});

test('ENTROPY can reach the carousel centre with CITADEL preselected', async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${startHereUrl}?era=citadel`, { waitUntil: 'domcontentloaded' });

  const carousel = page.locator('.start-era-grid');
  await expect(page.locator('[data-era-choice="citadel"]')).toHaveAttribute('aria-pressed', 'true');
  await carousel.scrollIntoViewIfNeeded();
  await carousel.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });

  await expect.poll(() => carousel.evaluate((element) => {
    const entropy = element.querySelector('[data-era-choice="entropy"]');
    const viewport = element.getBoundingClientRect();
    const card = entropy.getBoundingClientRect();
    return Math.abs((card.left + card.right - viewport.left - viewport.right) / 2);
  })).toBeLessThan(16);
});

test('each era has its own atlas treatment and a chapter image', async ({ page }) => {
  await page.goto(startHereUrl);
  const cards = page.locator('button[data-era-choice]');
  await expect(cards).toHaveCount(4);
  const colours = await cards.evaluateAll((items) => items.map((card) => getComputedStyle(card).backgroundColor));
  expect(new Set(colours).size).toBe(4);

  for (const era of ['citadel', 'smog', 'nearsight', 'entropy']) {
    await cards.filter({ hasText: era.toUpperCase() }).click();
    const chapter = page.locator(`[data-era-panel="${era}"] .start-focus`);
    await expect(chapter.getByRole('heading', { name: era.toUpperCase(), exact: true })).toBeVisible();
    const art = chapter.locator('.start-focus__art');
    await expect(art).toBeVisible();
    if (era === 'entropy') {
      await expect(art.locator('.start-map-mark')).toBeVisible();
    } else {
      await expect(art.locator('img')).toHaveAttribute('src', `/assets/maps/variants/Errack-${era.toUpperCase()}-960.webp`);
    }
  }
});

test('choosing an era reveals one focused primer and preserves precise era-primer handoffs', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  const citadelChoice = page.getByRole('button', { name: /CITADEL/ });
  await citadelChoice.click();

  await expect(citadelChoice).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-era-panel="citadel"]')).toBeVisible();
  await expect(page.locator('[data-era-panel="smog"]')).toBeHidden();
  await expect(page.locator('[data-era-panel="nearsight"]')).toBeHidden();
  await expect(page.locator('[data-era-panel="entropy"]')).toBeHidden();
  await expect(page).toHaveURL(/\?era=citadel(?:#.*)?$/);

  const panel = page.locator('[data-era-panel="citadel"]');
  await expect(panel.getByRole('link', { name: 'Read the CITADEL primer' })).toHaveAttribute('href', '/eras/citadel/');
  await expect(panel.locator('.start-powers .start-section-link')).toHaveAttribute('href', '/eras/citadel/#citadel-primer-powers');

  await panel.locator('[data-interest-button="strange"]').click();
  await expect(panel.locator('.start-forces .start-section-link')).toHaveAttribute('href', '/eras/citadel/#citadel-primer-knowledge');
  await expect(panel.locator('.start-force--myrkild .start-force__action')).toHaveAttribute('href', '/eras/citadel/#citadel-primer-essentials');
  await expect(panel.getByRole('link', { name: 'Naranor in CITADEL' })).toHaveAttribute('href', '/eras/citadel/#citadel-primer-knowledge');
});

test('selected dark showcase panels keep readable text in light mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-theme', 'light'));
  await page.goto(`${startHereUrl}?era=citadel`, { waitUntil: 'domcontentloaded' });

  const panel = page.locator('[data-era-panel="citadel"]');

  const contrast = async (textSelector, backgroundSelector) => panel.evaluate(
    (root, { textSelector, backgroundSelector }) => {
      const text = root.querySelector(textSelector);
      const background = root.querySelector(backgroundSelector) ?? document.querySelector(backgroundSelector);
      if (!(text instanceof HTMLElement) || !(background instanceof HTMLElement)) return 0;

      const toRgb = (value) => {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext('2d');
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data;
      };
      const luminance = ([r, g, b]) => {
        const channel = (value) => {
          const srgb = value / 255;
          return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
        };
        return .2126 * channel(r) + .7152 * channel(g) + .0722 * channel(b);
      };

      const foreground = luminance(toRgb(getComputedStyle(text).color));
      const backdrop = luminance(toRgb(getComputedStyle(background).backgroundColor));
      return (Math.max(foreground, backdrop) + .05) / (Math.min(foreground, backdrop) + .05);
    },
    { textSelector, backgroundSelector },
  );

  await panel.locator('[data-interest-button="strange"]').click();
  expect(await contrast('.start-force__copy p:not(.start-force__summary)', '.start-force')).toBeGreaterThan(4.5);
  expect(await contrast('.start-force__copy h3', '.start-force')).toBeGreaterThan(3);
  expect(await contrast('.start-force__action', '.start-force')).toBeGreaterThan(4.5);

  await panel.locator('[data-interest-button="world"]').click();
  expect(await contrast('.start-topic__copy p', '.start-topic-stage')).toBeGreaterThan(4.5);
  expect(await contrast('.start-topic__copy h3', '.start-topic-stage')).toBeGreaterThan(3);
  expect(await contrast('.start-topic__copy > a', '.start-topic-stage')).toBeGreaterThan(4.5);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await contrast('.start-topic__copy p', '.start-here-primer')).toBeGreaterThan(4.5);
  expect(await contrast('.start-topic__copy h3', '.start-here-primer')).toBeGreaterThan(3);
  expect(await contrast('.start-topic__copy > a', '.start-here-primer')).toBeGreaterThan(4.5);
});

test('SMOG dossiers react to pointers and use theme-aware Life sections', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('starlight-theme', 'light'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${startHereUrl}?era=smog`, { waitUntil: 'domcontentloaded' });

  const panel = page.locator('[data-era-panel="smog"]');
  await panel.locator('[data-interest-button="strange"]').click();

  const geometry = await panel.locator('.start-force-grid').evaluate((grid) => {
    const section = grid.closest('.start-forces');
    const pageRoot = document.querySelector('.start-here-primer');
    return {
      sectionBackground: getComputedStyle(section).backgroundColor,
      pageBackground: getComputedStyle(pageRoot).backgroundColor,
      cards: [...grid.querySelectorAll('.start-force')].map((card) => {
        const plate = card.querySelector('.start-force__plate').getBoundingClientRect();
        const badge = card.querySelector('.start-force__mark').getBoundingClientRect();
        return {
          centred: Math.abs((badge.left + badge.right) / 2 - (plate.left + plate.right) / 2),
          overlapsPlateBottom: badge.top < plate.bottom && badge.bottom > plate.bottom,
        };
      }),
    };
  });

  expect(geometry.sectionBackground).toBe(geometry.pageBackground);
  expect(geometry.cards).toHaveLength(2);
  for (const card of geometry.cards) {
    expect(card.centred).toBeLessThan(4);
    expect(card.overlapsPlateBottom).toBe(true);
  }
  await expect(panel.getByRole('link', { name: 'Nadir mark credit' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Zenith mark credit' })).toBeVisible();

  const myrkild = panel.locator('.start-force--myrkild');
  await myrkild.scrollIntoViewIfNeeded();
  const cardBox = await myrkild.boundingBox();
  expect(cardBox).not.toBeNull();
  await page.mouse.move(cardBox.x + cardBox.width * .25, cardBox.y + cardBox.height * .5);
  await expect.poll(() => myrkild.evaluate((card) => card.style.getPropertyValue('--card-glint-x'))).not.toBe('');
  const leftGlint = await myrkild.evaluate((card) => card.style.getPropertyValue('--card-glint-x'));
  await page.mouse.move(cardBox.x + cardBox.width * .75, cardBox.y + cardBox.height * .5);
  await expect.poll(() => myrkild.evaluate((card) => card.style.getPropertyValue('--card-glint-x'))).not.toBe(leftGlint);
  await expect(myrkild).not.toHaveCSS('transform', 'none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(myrkild).toHaveCSS('transform', 'none');
  await page.mouse.move(0, 0);
  await expect.poll(() => myrkild.evaluate((card) => card.style.getPropertyValue('--card-glint-x'))).toBe('');

  await panel.locator('[data-interest-button="world"]').click();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((selected) => {
      document.documentElement.dataset.theme = selected;
    }, theme);
    await expect(panel.locator('.start-topic-stage')).toHaveCSS(
      'background-color',
      await page.locator('.start-here-primer').evaluate((root) => getComputedStyle(root).backgroundColor),
    );
    await expect(panel.locator('.start-topic__visual').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(panel.locator('[data-topic-panel="world"] .start-topic__copy h3')).toBeVisible();
  }
});

test('interest chooser changes the showcase and reading route before topic switching', async ({ page }) => {
  await page.goto(`${startHereUrl}?era=nearsight`, { waitUntil: 'domcontentloaded' });

  const panel = page.locator('[data-era-panel="nearsight"]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-interest-panel="people"]')).toBeVisible();
  await expect(panel.locator('[data-interest-panel="strange"]')).toBeHidden();
  await expect(panel.locator('[data-interest-panel="world"]')).toBeHidden();

  const peopleRoute = panel.locator('[data-route-interest="people"]');
  await expect(peopleRoute.locator('.start-reading__item').first()).toHaveAttribute(
    'href', '/eras/nearsight/#nearsight-primer-powers',
  );

  const strangeInterest = panel.locator('[data-interest-button="strange"]');
  await strangeInterest.click();
  const strangeRoute = panel.locator('[data-route-interest="strange"]');
  await expect(strangeRoute).toBeVisible();
  await expect(peopleRoute).toBeHidden();
  await expect(strangeRoute.locator('.start-reading__item').first()).toHaveAttribute(
    'href', '/eras/nearsight/#nearsight-primer-essentials',
  );

  const worldInterest = panel.locator('[data-interest-button="world"]');
  await worldInterest.click();
  await expect(worldInterest).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-interest-panel="people"]')).toBeHidden();
  await expect(panel.locator('[data-interest-panel="world"]')).toBeVisible();

  const worldRoute = panel.locator('[data-route-interest="world"]');
  await expect(worldRoute).toBeVisible();
  await expect(strangeRoute).toBeHidden();
  await expect(worldRoute.locator('.start-reading__item').first()).toHaveAttribute(
    'href', '/eras/nearsight/#nearsight-primer-world',
  );
  await expect(worldRoute.locator('.start-reading__item').first().locator('strong')).toHaveText('Errack');

  const worldButton = panel.locator('[data-topic-button="world"]');
  const resonanceButton = panel.locator('[data-topic-button="resonance"]');
  const knowledgeButton = panel.locator('[data-topic-button="knowledge"]');

  await expect(worldButton).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-topic-panel="world"]')).toBeVisible();

  await resonanceButton.click();
  await expect(resonanceButton).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-topic-panel="resonance"]')).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Resonance in NEARSIGHT' })).toHaveAttribute(
    'href',
    '/eras/nearsight/#nearsight-primer-essentials',
  );

  await knowledgeButton.click();
  await expect(panel.locator('[data-topic-panel="knowledge"]')).toBeVisible();
  await expect(panel.locator('[data-topic-panel="knowledge"] > .start-topic__copy > a')).toHaveAttribute(
    'href',
    '/eras/nearsight/#nearsight-primer-knowledge',
  );
});

test('individual powers link to articles without repeating the overview link', async ({ page }) => {
  await page.goto(`${startHereUrl}?era=entropy`, { waitUntil: 'domcontentloaded' });

  const panel = page.locator('[data-era-panel="entropy"]');
  await expect(panel).toBeVisible();

  await expect(panel.locator('.start-powers .start-section-link')).toHaveAttribute(
    'href',
    '/eras/entropy/#entropy-primer-powers',
  );
  await expect(panel.locator('.start-power-list').getByRole('link', { name: 'Powers of ENTROPY' })).toHaveCount(0);
  await expect(panel.getByRole('link', { name: 'Event: The Juggernaut Compact' })).toHaveAttribute(
    'href',
    '/eras/entropy/events/the-juggernaut-compact/',
  );
  await expect(panel.getByRole('link', { name: 'Event: The Pathfinder Exodus' })).toHaveAttribute(
    'href',
    '/eras/entropy/events/the-pathfinder-exodus/',
  );
});

test('narrow layout remains image-led without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${startHereUrl}?era=citadel`, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.start-era-choice')).toHaveCount(4);
  await expect(page.locator('mobile-starlight-toc')).toBeHidden();
  await expect(page.locator('[data-era-panel="citadel"]')).toBeVisible();

  const state = await page.evaluate(() => {
    const eraStrip = document.querySelector('.start-era-grid');
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      heroHeight: document.querySelector('.start-hero').getBoundingClientRect().height,
      eraDisplay: getComputedStyle(eraStrip).display,
      eraScrollable: eraStrip.scrollWidth > eraStrip.clientWidth,
      nextEraVisible: document.querySelector('[data-era-choice="smog"]').getBoundingClientRect().left < eraStrip.getBoundingClientRect().right,
      transforms: [...document.querySelectorAll('[data-era-choice]')].map((item) => getComputedStyle(item).transform),
      powerColumns: getComputedStyle(document.querySelector('[data-era-panel="citadel"] .start-power-list')).gridTemplateColumns.split(' ').length,
    };
  });

  expect(state.overflow).toBe(false);
  expect(state.heroHeight).toBeLessThan(520);
  expect(state.eraDisplay).toBe('flex');
  expect(state.eraScrollable).toBe(true);
  expect(state.nextEraVisible).toBe(true);
  expect(new Set(state.transforms).size).toBeGreaterThan(1);
  expect(state.powerColumns).toBe(1);

  const panel = page.locator('[data-era-panel="citadel"]');
  await panel.locator('[data-interest-button="world"]').click();
  const visual = panel.locator('[data-topic-panel="world"] .start-topic__visual');
  const map = visual.locator('img');
  const mapSize = await visual.evaluate((element) => ({
    frame: element.getBoundingClientRect().height,
    image: element.querySelector('img').getBoundingClientRect().height,
  }));
  expect(mapSize.frame - mapSize.image).toBeLessThan(48);

  await panel.locator('[data-topic-button="resonance"]').click();
  const resonanceHeight = await panel.locator('[data-topic-panel="resonance"] .start-topic__visual')
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(resonanceHeight).toBeLessThan(190);
  await expect.poll(async () => panel.locator('[data-topic-panel="resonance"] img')
    .evaluate((image) => image.getBoundingClientRect().width)).toBeGreaterThan(180);

  const routeHeight = await panel.locator('[data-route-interest="world"] .start-reading__item').first()
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(routeHeight).toBeLessThan(300);
});

test('Start Here suppresses article-only footer metadata and discussion modules', async ({ page }) => {
  await page.goto(startHereUrl, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.start-here-primer')).toBeVisible();
  await expect(page.locator('.codex-page-deck')).toBeHidden();
  await expect(page.locator('.codex-edit-link')).toBeHidden();
  await expect(page.locator('.codex-contributors')).toBeHidden();
  await expect(page.locator('.codex-webmentions')).toBeHidden();
  await expect(page.locator('giscus-comments')).toBeHidden();
});

test('all four eras work from the keyboard and respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const scrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function (options) {
      const era = this.dataset.eraPanel;
      if (era && typeof options === 'object') this.dataset.scrollBehavior = options.behavior;
      return scrollIntoView.call(this, options);
    };
  });
  await page.goto(startHereUrl);

  await page.getByRole('link', { name: 'Choose an era' }).click();
  await expect(page).toHaveURL(/#start-eras$/);

  for (const era of ['citadel', 'smog', 'nearsight', 'entropy']) {
    const choice = page.locator(`[data-era-choice="${era}"]`);
    const panel = page.locator(`[data-era-panel="${era}"]`);
    await choice.focus();
    await choice.press(era === 'smog' ? 'Space' : 'Enter');
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-era-choice][aria-pressed="true"]')).toHaveCount(1);
    await expect.poll(async () => choice.evaluate((card) => {
      const viewport = card.parentElement;
      const cardCentre = card.offsetLeft - viewport.scrollLeft + card.offsetWidth / 2;
      return Math.abs(cardCentre - viewport.clientWidth / 2);
    })).toBeLessThan(12);
    await expect(panel).toHaveAttribute('data-scroll-behavior', 'instant');
    await expect(page.locator('[data-era-panel]:visible')).toHaveCount(1);
    await expect(panel.getByRole('heading', { name: era.toUpperCase(), exact: true })).toBeFocused();

    const worldInterest = panel.locator('[data-interest-button="world"]');
    await worldInterest.focus();
    await worldInterest.press('Space');
    await expect(worldInterest).toHaveAttribute('aria-pressed', 'true');
    await expect(worldInterest).toBeFocused();
    await expect.poll(async () => worldInterest.evaluate((button) => {
      const bounds = button.getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
    })).toBe(true);
    await expect(panel.locator('[data-interest-panel]:visible')).toHaveCount(1);
    await expect(panel.locator('[data-interest-panel="world"]')).toBeVisible();

    for (const topic of ['resonance', 'knowledge', 'world']) {
      const button = panel.locator(`[data-topic-button="${topic}"]`);
      await button.focus();
      await button.press('Space');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(panel.locator('[data-topic-panel]:visible')).toHaveCount(1);
      await expect(panel.locator(`[data-topic-panel="${topic}"]`)).toBeVisible();
    }
  }
  await page.locator('[data-era-panel="entropy"]').getByRole('link', { name: 'Change era' }).click();
  await expect(page.getByRole('region', { name: 'Choose an era' })).toBeFocused();
  await expect(page.locator('[data-era-choice][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-era-panel]:visible')).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]era=/);
});

test('era links still navigate to primers without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto(startHereUrl);
    await expect(page.getByRole('button', { name: /SMOG/ })).toHaveCount(0);
    await page.getByRole('group', { name: 'Choose an era' }).getByRole('link', { name: /^SMOG/ }).click();
    await expect(page).toHaveURL(/\/eras\/smog\/$/);
  } finally {
    await context.close();
  }
});

test('credits are reachable on the artwork and on the Resonance panel', async ({ page }) => {
  await page.goto(`${startHereUrl}?era=citadel`);
  const panel = page.locator('[data-era-panel="citadel"]');
  for (const credit of [
    panel.getByRole('link', { name: 'Okse flag credit' }),
    panel.getByRole('link', { name: 'Krass flag credit' }),
  ]) {
    await expect(credit).toHaveAttribute('href', /^\/attribution\//);
    await credit.click({ trial: true });
    await credit.focus();
    await expect(credit).toBeFocused();
  }

  await panel.locator('[data-interest-button="strange"]').click();
  for (const credit of [
    panel.getByRole('link', { name: 'Nadir mark credit' }),
    panel.getByRole('link', { name: 'Zenith mark credit' }),
  ]) {
    await expect(credit).toHaveAttribute('href', /^\/attribution\//);
    await credit.click({ trial: true });
    await credit.focus();
    await expect(credit).toBeFocused();
  }

  await panel.locator('[data-interest-button="world"]').click();
  await panel.getByRole('button', { name: 'Resonance', exact: true }).click();
  const resonanceCredit = panel.getByRole('link', { name: 'Resonance artwork credit' });
  await expect(resonanceCredit).toHaveAttribute('href', /^\/attribution\//);
  await resonanceCredit.click({ trial: true });
});
