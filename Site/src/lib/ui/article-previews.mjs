import { computeSafeFloatingPosition, getVisualViewportRect } from './floating-position.mjs';
import { extractArticlePreview } from './article-preview-content.mjs';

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
  panel.innerHTML = '<header class="codex-preview-bar"><h2 id="codex-preview-title"></h2><button type="button" data-preview-pin aria-pressed="false">Pin</button><button type="button" data-preview-expand aria-pressed="false">Expand</button><button type="button" data-preview-close aria-label="Close article preview">Close</button></header><div class="codex-article-preview-body" tabindex="0" role="region" aria-label="Article content"><p role="status"></p><div class="sl-markdown-content"></div></div><footer><a data-preview-open>Read full article</a></footer>';
  return panel;
}

function setWindowPosition(panel, view, x, y) {
  const bounds = getVisualViewportRect(view);
  const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)));
  panel.style.left = clamp(x, bounds.left + 8, bounds.right - panel.offsetWidth - 8) + 'px';
  panel.style.top = clamp(y, bounds.top + 8, bounds.bottom - panel.offsetHeight - 8) + 'px';
}

function installWindowControls(panel, view, listen, pin) {
  const bar = panel.querySelector('.codex-preview-bar');
  const expand = panel.querySelector('[data-preview-expand]');
  let drag;
  listen(bar, 'pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button') || event.pointerType === 'touch') return;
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
    expand.textContent = expanded ? 'Restore' : 'Expand';
    panel.classList.toggle('is-expanded', expanded);
    panel.style.removeProperty('width');
    panel.style.removeProperty('height');
    clampPosition();
  });
  listen(view, 'resize', clampPosition);
  if (view.visualViewport) {
    listen(view.visualViewport, 'resize', clampPosition);
    listen(view.visualViewport, 'scroll', clampPosition);
  }
  const observer = new ResizeObserver(clampPosition);
  observer.observe(panel);
  return () => observer.disconnect();
}

export function installArticlePreviews(article, entries, prepareSensitiveMedia) {
  const doc = article.ownerDocument;
  const view = doc.defaultView;
  const buttons = [];
  const events = new AbortController();
  const listen = (target, type, handler, options = {}) =>
    target.addEventListener(type, handler, { ...options, signal: events.signal });
  const panel = createPreview(doc);
  const title = panel.querySelector('h2');
  const pinButton = panel.querySelector('[data-preview-pin]');
  const closeButton = panel.querySelector('[data-preview-close]');
  const body = panel.querySelector('.codex-article-preview-body');
  const status = body.querySelector('[role="status"]');
  const content = body.querySelector('.sl-markdown-content');
  const openLink = panel.querySelector('[data-preview-open]');
  let active;
  let request;
  let timer;
  let pinned = false;
  let suppressFocus = false;

  function setPinned(value) {
    pinned = value;
    pinButton.setAttribute('aria-pressed', String(value));
    pinButton.textContent = value ? 'Unpin' : 'Pin';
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
    setPinned(false);
    if (restoreFocus && previous) previous.trigger.focus({ preventScroll: true });
    suppressFocus = false;
  }

  function scheduleHide() {
    clearTimeout(timer);
    if (pinned || panel.contains(doc.activeElement)) return;
    timer = setTimeout(() => {
      if (!panel.matches(':hover') && !active?.trigger.matches(':hover') &&
          !panel.contains(doc.activeElement)) hide();
    }, 350);
  }

  function position(trigger) {
    const viewportRect = getVisualViewportRect(view);
    panel.style.setProperty('--preview-max-width', Math.max(0, viewportRect.width - 16) + 'px');
    panel.style.setProperty('--preview-max-height', Math.max(0, viewportRect.height - 16) + 'px');
    const { x, y } = computeSafeFloatingPosition({
      anchorRect: trigger.getBoundingClientRect(),
      floatingRect: panel.getBoundingClientRect(),
      viewportRect,
      gap: 6,
    });
    setWindowPosition(panel, view, x, y);
  }

  async function load(route, entry, signal) {
    try {
      const result = await readPreview(doc, route, signal);
      if (!result || signal.aborted) return;
      body.dataset.eraStyle = result.eraStyle;
      content.innerHTML = result.html;
      prepareSensitiveMedia(body);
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
        closeButton.focus({ preventScroll: true });
      }
      return;
    }
    if (pinned && !explicit) return;
    hide();
    active = { trigger: explicit ? button : link, button };
    button.setAttribute('aria-expanded', 'true');
    title.textContent = entry.title;
    openLink.href = link.href;
    delete body.dataset.eraStyle;
    status.textContent = 'Loading article…';
    panel.hidden = false;
    if ('showPopover' in panel) panel.showPopover();
    position(active.trigger);
    setPinned(explicit);
    if (explicit) closeButton.focus({ preventScroll: true });
    request = new AbortController();
    void load(route, entry, request.signal);
  }

  for (const link of article.querySelectorAll('a[href]')) {
    if (!link.textContent.trim() || link.querySelector('img, svg') || link.hasAttribute('download')) continue;
    const route = previewRoute(link.getAttribute('href'), view.location.href);
    const entry = route && Object.hasOwn(entries, route) ? entries[route] : undefined;
    if (!entry) continue;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'codex-article-preview-trigger';
    button.textContent = 'ⓘ';
    button.setAttribute('aria-label', 'Preview ' + entry.title);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
    link.after(button);
    buttons.push(button);
    listen(button, 'click', () => show(link, button, route, entry, true));
    listen(link, 'pointerenter', (event) => {
      if (event.pointerType === 'touch' || pinned) return;
      clearTimeout(timer);
      timer = setTimeout(() => show(link, button, route, entry), 350);
    });
    listen(link, 'pointerleave', scheduleHide);
    listen(link, 'focus', () => {
      if (!suppressFocus) show(link, button, route, entry);
    });
    listen(link, 'blur', scheduleHide);
    listen(button, 'blur', scheduleHide);
  }
  if (!buttons.length) return () => events.abort();
  doc.body.append(panel);
  const cleanupWindow = installWindowControls(panel, view, listen, () => setPinned(true));
  listen(pinButton, 'click', () => setPinned(!pinned));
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
    hide();
    cleanupWindow();
    events.abort();
    panel.remove();
    buttons.forEach((button) => button.remove());
  };
}
