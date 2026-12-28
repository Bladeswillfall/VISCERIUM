import { computeSafeFloatingPosition, getVisualViewportRect } from './floating-position.mjs';
import { renderIconMarkup } from '../icon-spec.mjs';

export function previewRoute(href, currentUrl) {
  if (!href || href.startsWith('#')) return null;
  try {
    const current = new URL(currentUrl);
    const target = new URL(href, current);
    const path = (url) => url.pathname.replace(/\/+$/, '') + '/';
    if (target.origin !== current.origin || path(target) === path(current)) return null;
    return path(target);
  } catch {
    return null;
  }
}

const cache = new Map();

async function readPreview(doc, route, signal) {
  if (cache.has(route)) return cache.get(route);
  const response = await fetch(route, { signal, redirect: 'error' });
  if (!response.ok) throw new Error('Preview unavailable');
  const { extractArticlePreview } = await import('./article-preview-content.mjs');
  const content = extractArticlePreview(doc, await response.text(), response.url);
  if (signal.aborted) return null;
  // Bound the session cache so long browsing sessions do not retain every article.
  if (cache.size >= 12) cache.delete(cache.keys().next().value);
  cache.set(route, content);
  return content;
}

function createPreview(doc) {
  const panel = doc.createElement('section');
  panel.id = 'codex-article-preview';
  panel.className = 'codex-article-preview';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'codex-preview-title');
  panel.hidden = true;
  if ('showPopover' in panel) panel.setAttribute('popover', 'manual');
  panel.innerHTML = `<header class="codex-preview-bar"><span class="codex-preview-grip" title="Drag to move" aria-hidden="true">${renderIconMarkup('grip-dots-vertical')}</span><h2 id="codex-preview-title"></h2><button type="button" data-preview-pin aria-label="Pin preview" title="Pin" aria-pressed="false" hidden>${renderIconMarkup('push-pin')}</button><button type="button" data-preview-expand aria-label="Maximise" title="Maximise" aria-pressed="false" hidden>${renderIconMarkup('fit-screen')}</button><button type="button" data-preview-close aria-label="Close article preview" title="Close">${renderIconMarkup('close')}</button></header><div class="codex-article-preview-body" role="region" aria-label="Article content"><div data-preview-summary></div><p role="status"></p><div class="codex-preview-layout"><div class="codex-preview-prose"><header class="codex-preview-identity" hidden><figure data-preview-artwork hidden></figure><h1></h1><p class="codex-preview-meta"></p></header><div class="sl-markdown-content"></div></div><aside class="codex-preview-reference" aria-label="Article reference" hidden></aside></div></div><footer><a data-preview-open>${renderIconMarkup('article')}<span>Read full article</span></a><button type="button" data-preview-read aria-label="Expand preview" title="Expand preview">${renderIconMarkup('expand-preview')}</button></footer>`;
  return panel;
}

function setWindowPosition(panel, view, x, y) {
  const bounds = getVisualViewportRect(view);
  const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)));
  panel.style.left = clamp(x, bounds.left + 8, bounds.right - panel.offsetWidth - 8) + 'px';
  panel.style.top = clamp(y, bounds.top + 8, bounds.bottom - panel.offsetHeight - 8) + 'px';
}

function installWindowControls(panel, view, listen, pin, onMaximise) {
  const bar = panel.querySelector('.codex-preview-bar');
  const expand = panel.querySelector('[data-preview-expand]');
  let drag;
  listen(bar, 'pointerdown', (event) => {
    if (!panel.classList.contains('is-reader') || panel.classList.contains('is-expanded') || event.button !== 0 || event.target.closest('button') || event.pointerType === 'touch') return;
    const rect = panel.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
    bar.setPointerCapture(event.pointerId);
    pin();
    event.preventDefault();
  });
  listen(bar, 'pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    setWindowPosition(panel, view, event.clientX - drag.x, event.clientY - drag.y);
  });
  listen(bar, 'lostpointercapture', () => { drag = undefined; });
  const clampPosition = () => {
    if (panel.hidden) return;
    const bounds = getVisualViewportRect(view);
    panel.style.setProperty('--preview-max-width', Math.max(0, bounds.width - 16) + 'px');
    panel.style.setProperty('--preview-max-height', Math.max(0, bounds.height - 16) + 'px');
    const rect = panel.getBoundingClientRect();
    setWindowPosition(panel, view, rect.left, rect.top);
  };
  listen(expand, 'click', () => {
    pin();
    const expanded = expand.getAttribute('aria-pressed') !== 'true';
    expand.setAttribute('aria-pressed', String(expanded));
    expand.setAttribute('aria-label', expanded ? 'Restore' : 'Maximise');
    expand.title = expanded ? 'Restore' : 'Maximise';
    expand.innerHTML = renderIconMarkup(expanded ? 'restore-window' : 'fit-screen');
    panel.classList.toggle('is-expanded', expanded);
    onMaximise(expanded);
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    clampPosition();
  });
  listen(view, 'resize', clampPosition);
  if (view.visualViewport) {
    listen(view.visualViewport, 'resize', clampPosition);
    listen(view.visualViewport, 'scroll', clampPosition);
  }
  const body = panel.querySelector('.codex-article-preview-body');
  const observer = new ResizeObserver(() => {
    clampPosition();
    // Inactive scroll timelines can retain their last mask after a resize.
    body.toggleAttribute('data-preview-overflow', body.scrollHeight > body.clientHeight);
  });
  observer.observe(panel);
  observer.observe(body);
  observer.observe(body.querySelector('.codex-preview-layout'));
  return () => observer.disconnect();
}

export function installArticlePreviews(article, entries, prepareSensitiveMedia) {
  const doc = article.ownerDocument;
  const view = doc.defaultView;
  const buttons = new Map();
  const buttonLinks = new WeakMap();
  const events = new AbortController();
  const listen = (target, type, handler, options = {}) =>
    target.addEventListener(type, handler, { ...options, signal: events.signal });
  const panel = createPreview(doc);
  const title = panel.querySelector('h2');
  const pinButton = panel.querySelector('[data-preview-pin]');
  const closeButton = panel.querySelector('[data-preview-close]');
  const body = panel.querySelector('.codex-article-preview-body');
  const summary = body.querySelector('[data-preview-summary]');
  const readButton = panel.querySelector('[data-preview-read]');
  const maximise = panel.querySelector('[data-preview-expand]');
  const status = body.querySelector('[role="status"]');
  const content = body.querySelector('.sl-markdown-content');
  const identity = body.querySelector('.codex-preview-identity');
  const artwork = identity.querySelector('[data-preview-artwork]');
  const reference = body.querySelector('.codex-preview-reference');
  const openLink = panel.querySelector('[data-preview-open]');
  let active;
  let readerContent;
  let request;
  let timer;
  let pinned = false;
  let suppressFocus = false;

  function setPinned(value) {
    pinned = value;
    pinButton.setAttribute('aria-pressed', String(value));
    pinButton.title = value ? 'Unpin' : 'Pin';
    clearTimeout(timer);
  }

  function hide(restoreFocus = false) {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
    const previous = active;
    active = undefined;
    previous?.button.setAttribute('aria-expanded', 'false');
    suppressFocus = true;
    if ('hidePopover' in panel && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
    content.replaceChildren();
    readerContent = undefined;
    identity.hidden = true;
    artwork.hidden = true;
    artwork.replaceChildren();
    reference.hidden = true;
    reference.replaceChildren();
    summary.replaceChildren();
    summary.hidden = false;
    readButton.hidden = false;
    pinButton.hidden = true;
    maximise.hidden = true;
    maximise.setAttribute('aria-pressed', 'false');
    maximise.setAttribute('aria-label', 'Maximise');
    maximise.title = 'Maximise';
    maximise.innerHTML = renderIconMarkup('fit-screen');
    panel.classList.remove('is-reader', 'is-expanded');
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    body.removeAttribute('tabindex');
    body.scrollTop = 0;
    status.textContent = '';
    setPinned(false);
    if (restoreFocus && previous) previous.trigger.focus({ preventScroll: true });
    suppressFocus = false;
  }

  function scheduleHide() {
    clearTimeout(timer);
    if (!active || pinned || panel.contains(doc.activeElement)) return;
    timer = setTimeout(() => {
      if (!panel.matches(':hover') && !active?.trigger.matches(':hover') && !active?.button.matches(':hover') &&
          doc.activeElement !== active?.trigger && doc.activeElement !== active?.button &&
          !panel.contains(doc.activeElement)) hide();
    }, 350);
  }

  function position(trigger) {
    const viewportRect = getVisualViewportRect(view);
    panel.style.setProperty('--preview-max-width', Math.max(0, viewportRect.width - 16) + 'px');
    panel.style.setProperty('--preview-max-height', Math.max(0, viewportRect.height - 16) + 'px');
    const { x, y, placement, arrowX, arrowY, overflow } = computeSafeFloatingPosition({
      anchorRect: trigger.getBoundingClientRect(),
      floatingRect: panel.getBoundingClientRect(),
      viewportRect,
      gap: panel.classList.contains('is-reader') ? 6 : 8,
    });
    setWindowPosition(panel, view, x, y);
    panel.dataset.previewPlacement = Object.values(overflow).some(Boolean) ? '' : placement;
    const onFooter = placement === 'top' ||
      (['left', 'right'].includes(placement) && arrowY >= panel.querySelector('footer').offsetTop);
    panel.dataset.previewPointerSurface = onFooter ? 'footer' : 'body';
    panel.style.setProperty('--preview-arrow-x', arrowX + 'px');
    panel.style.setProperty('--preview-arrow-y', arrowY + 'px');
  }

  function renderSummary(entry) {
    const meta = doc.createElement('p');
    meta.className = 'codex-preview-meta';
    meta.textContent = [...new Set([entry.category, entry.era].filter(Boolean))].join(' · ');
    const description = doc.createElement('p');
    description.className = 'codex-preview-description';
    description.textContent = entry.description || '';
    if (meta.textContent) summary.append(meta);
    if (description.textContent) summary.append(description);
    if (!entry.image) return;
    const figure = doc.createElement('figure');
    const image = doc.createElement('img');
    image.alt = entry.imageAlt || '';
    image.decoding = 'async';
    image.addEventListener('load', () => {
      if (!summary.contains(figure)) return;
      figure.classList.toggle('is-portrait', image.naturalHeight > image.naturalWidth && !figure.hasAttribute('data-sensitive-media'));
      if (active && !panel.classList.contains('is-reader')) position(active.trigger);
    }, { once: true });
    image.addEventListener('error', () => {
      if (!summary.contains(figure)) return;
      figure.remove();
      if (active && !panel.classList.contains('is-reader')) position(active.trigger);
    }, { once: true });
    image.src = entry.image;
    figure.append(image);
    summary.prepend(figure);
    prepareSensitiveMedia(body);
  }

  function openReader() {
    if (!active || panel.classList.contains('is-reader')) return;
    const { route, entry, trigger } = active;
    panel.classList.add('is-reader');
    summary.hidden = true;
    summary.replaceChildren();
    readButton.hidden = true;
    pinButton.hidden = false;
    maximise.hidden = false;
    body.tabIndex = 0;
    setPinned(true);
    status.textContent = 'Loading article…';
    position(trigger);
    body.focus({ preventScroll: true });
    request = new AbortController();
    void load(route, entry, request.signal);
  }

  function syncReadingMode(expanded) {
    identity.hidden = !expanded;
    reference.hidden = !expanded || !reference.childElementCount;
    if (!expanded || !readerContent) return;
    if (artwork.childElementCount || reference.childElementCount) return;

    artwork.innerHTML = readerContent.headerHtml;
    artwork.hidden = !artwork.querySelector('img');
    if (readerContent.referenceHtml.trim()) {
      const section = doc.createElement('section');
      section.innerHTML = readerContent.referenceHtml;
      if (section.textContent.trim() || section.querySelector('img')) {
        const label = doc.createElement('h2');
        label.textContent = 'Reference';
        section.prepend(label);
        reference.append(section);
      }
    }

    const headings = [...content.querySelectorAll('h2, h3, h4')].filter((heading) => heading.textContent.trim());
    if (headings.length > 1) {
      const nav = doc.createElement('nav');
      nav.setAttribute('aria-label', 'On this page');
      const label = doc.createElement('h2');
      label.textContent = 'On this page';
      const list = doc.createElement('ul');
      headings.forEach((heading) => {
        const item = doc.createElement('li');
        if (heading.tagName !== 'H2') item.className = 'codex-preview-toc-subsection';
        const button = doc.createElement('button');
        button.type = 'button';
        button.textContent = heading.textContent.trim();
        button.addEventListener('click', () => {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
          body.scrollTop += heading.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
        });
        item.append(button);
        list.append(item);
      });
      nav.append(label, list);
      reference.prepend(nav);
    }
    reference.hidden = !reference.childElementCount;
    prepareSensitiveMedia(identity);
    prepareSensitiveMedia(reference);
  }

  async function load(route, entry, signal) {
    try {
      const result = await readPreview(doc, route, signal);
      if (!result || signal.aborted) return;
      readerContent = result;
      body.dataset.eraStyle = result.eraStyle;
      content.innerHTML = result.html;
      prepareSensitiveMedia(body);
      syncReadingMode(panel.classList.contains('is-expanded'));
      status.textContent = '';
      body.scrollTop = 0;
    } catch {
      if (!signal.aborted) status.textContent = entry.description
        ? entry.description + ' Open the full article to continue reading.'
        : 'Preview unavailable. Open the full article to continue reading.';
    }
  }

  function show(link, button, route, entry, explicit = false) {
    clearTimeout(timer);
    if (active?.button === button) {
      if (explicit) {
        active.trigger = button;
        setPinned(true);
        (panel.classList.contains('is-reader') ? body : readButton).focus({ preventScroll: true });
      }
      return;
    }
    if (pinned && !explicit) return;
    hide();
    active = { trigger: explicit ? button : link, button, route, entry };
    button.setAttribute('aria-expanded', 'true');
    title.textContent = entry.title;
    identity.querySelector('h1').textContent = entry.title;
    identity.querySelector('p').textContent = [...new Set([entry.category, entry.era].filter(Boolean))].join(' · ');
    openLink.href = link.href;
    delete body.dataset.eraStyle;
    renderSummary(entry);
    status.textContent = '';
    panel.hidden = false;
    if ('showPopover' in panel) panel.showPopover();
    position(active.trigger);
    setPinned(explicit);
    if (explicit) readButton.focus({ preventScroll: true });
  }

  function syncLinks() {
    const links = [...article.querySelectorAll('main a[href], .codex-sidebar-card a[href], .codex-referenced-in a[href]')]
      .filter((link) => !link.closest('nav, [role="navigation"], [data-smart-tooltip], .codex-article-preview, .record, .home-era-card, .home-route-card, .start-route-card, [data-codex-storyteller-content], [role="menu"], [role="tablist"]')
        && link.textContent.trim() && !link.querySelector('img') && !link.hasAttribute('download'));
    const eligible = new Map(links.map((link) => [link, previewRoute(link.getAttribute('href'), view.location.href)])
      .filter(([, route]) => route && Object.hasOwn(entries, route)));
    for (const [link, record] of buttons) {
      if (eligible.get(link) === record.route && record.button.parentNode === link.parentNode) continue;
      clearTimeout(timer);
      if (active?.button === record.button) hide();
      buttonLinks.delete(record.button);
      record.button.remove();
      buttons.delete(link);
    }
    for (const [link, route] of eligible) {
      if (buttons.has(link)) continue;
      const entry = entries[route];
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'codex-article-preview-trigger';
      button.innerHTML = renderIconMarkup('visibility');
      button.title = 'Preview ' + entry.title;
      button.setAttribute('aria-label', 'Preview ' + entry.title);
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', panel.id);
      button.setAttribute('aria-expanded', 'false');
      link.after(button);
      buttons.set(link, { button, route });
      buttonLinks.set(button, link);
    }
  }
  // One set of listeners covers both initial and dynamically inserted links.
  // Pointer enter/leave and focus/blur do not bubble, so use capture.
  listen(article, 'click', (event) => {
    const button = event.target.closest?.('.codex-article-preview-trigger');
    const link = buttonLinks.get(button);
    const record = buttons.get(link);
    if (record) show(link, button, record.route, entries[record.route], true);
  });
  listen(article, 'pointerenter', (event) => {
    if (buttonLinks.has(event.target)) {
      clearTimeout(timer);
      return;
    }
    const link = event.target;
    const record = buttons.get(link);
    if (!record || event.pointerType === 'touch' || pinned) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(link, record.button, record.route, entries[record.route]), 650);
  }, { capture: true });
  listen(article, 'focus', (event) => {
    const link = event.target;
    const record = buttons.get(link);
    if (record && !suppressFocus) show(link, record.button, record.route, entries[record.route]);
  }, { capture: true });
  const leaveTrigger = (event) => {
    if (buttons.has(event.target) || buttonLinks.has(event.target)) scheduleHide();
  };
  listen(article, 'pointerleave', leaveTrigger, { capture: true });
  listen(article, 'blur', leaveTrigger, { capture: true });

  // Dynamic maps, timelines and graph panels insert and replace ordinary links.
  const observer = new MutationObserver((records) => {
    if (records.some((record) => !panel.contains(record.target) &&
      (record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some((node) =>
        node !== panel && node.nodeType === 1 && (node.matches('a[href]') || node.querySelector('a[href]')))))) syncLinks();
  });
  syncLinks();
  observer.observe(article, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  doc.body.append(panel);
  const cleanupWindow = installWindowControls(panel, view, listen, () => setPinned(true), syncReadingMode);
  listen(readButton, 'click', openReader);
  listen(pinButton, 'click', () => setPinned(!pinned));
  listen(view, 'scroll', () => {
    if (active && !pinned && !panel.contains(doc.activeElement)) hide();
  }, { passive: true });
  listen(closeButton, 'click', () => hide(true));
  listen(panel, 'pointerenter', () => clearTimeout(timer));
  listen(panel, 'pointerleave', scheduleHide);
  listen(panel, 'focusout', scheduleHide);
  listen(doc, 'keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.preventDefault();
    hide(panel.contains(doc.activeElement));
  });
  listen(doc, 'pointerdown', (event) => {
    if (active && !pinned && !active.trigger.contains(event.target) &&
        !active.button.contains(event.target) && !panel.contains(event.target)) hide();
  });
  return () => {
    observer.disconnect();
    hide();
    cleanupWindow();
    events.abort();
    panel.remove();
    buttons.forEach(({ button }) => { button.remove(); });
    buttons.clear();
  };
}
