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
  panel.inert = true;
  if ('showPopover' in panel) panel.setAttribute('popover', 'manual');
  panel.innerHTML = '<header class="codex-preview-bar"><h2 id="codex-preview-title"></h2><button type="button" data-preview-pin aria-pressed="false" title="Keep preview open">Pin</button><button type="button" data-preview-expand aria-pressed="false" aria-label="Expand" title="Expand"><span aria-hidden="true"></span></button><button type="button" data-preview-close aria-label="Close article preview" title="Close article preview"><span aria-hidden="true"></span></button></header><div class="codex-article-preview-body" tabindex="0" role="region" aria-label="Article content"><p role="status"></p><div class="sl-markdown-content"></div></div><footer><a data-preview-open>Read full article</a></footer>';
  return panel;
}

function setWindowPosition(panel, view, x, y) {
  const bounds = getVisualViewportRect(view);
  const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)));
  panel.style.left = clamp(x, bounds.left + 8, bounds.right - panel.offsetWidth - 8) + 'px';
  panel.style.top = clamp(y, bounds.top + 8, bounds.bottom - panel.offsetHeight - 8) + 'px';
}

function tryNativeAnchor(panel, view, anchorRect, viewportRect) {
  if (!view.CSS.supports('position-area: bottom') ||
      !view.CSS.supports('position-try-fallbacks: flip-block') ||
      !view.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      (view.visualViewport?.scale ?? 1) !== 1 || !('showPopover' in panel)) return false;
  panel.style.removeProperty('left');
  panel.style.removeProperty('top');
  panel.classList.add('is-anchored');
  const rect = panel.getBoundingClientRect();
  return rect.left >= viewportRect.left + 8 && rect.top >= viewportRect.top + 8 &&
    rect.right <= viewportRect.right - 8 && rect.bottom <= viewportRect.bottom - 8 &&
    (rect.top >= anchorRect.bottom || rect.bottom <= anchorRect.top ||
     rect.left >= anchorRect.right || rect.right <= anchorRect.left);
}

function setExpanded(panel, expanded) {
  const button = panel.querySelector('[data-preview-expand]');
  const label = expanded ? 'Restore' : 'Expand';
  button.setAttribute('aria-pressed', String(expanded));
  button.setAttribute('aria-label', label);
  button.title = label;
  panel.classList.toggle('is-expanded', expanded);
  panel.style.removeProperty('width');
  panel.style.removeProperty('height');
}

function installWindowControls(panel, view, listen, pin, reposition) {
  const bar = panel.querySelector('.codex-preview-bar');
  const expand = panel.querySelector('[data-preview-expand]');
  let drag;
  let restoredRect;
  listen(bar, 'pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button') || event.pointerType === 'touch' || panel.classList.contains('is-expanded')) return;
    pin();
    const rect = panel.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
    bar.setPointerCapture(event.pointerId);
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
    if (!panel.classList.contains('is-pinned')) {
      reposition();
      return;
    }
    const rect = panel.getBoundingClientRect();
    setWindowPosition(panel, view, rect.left, rect.top);
  };
  listen(expand, 'click', () => {
    const body = panel.querySelector('.codex-article-preview-body');
    const top = body.getBoundingClientRect().top;
    const leading = [...body.querySelectorAll('.sl-markdown-content > *')]
      .find((node) => node.getBoundingClientRect().bottom > top);
    const offset = leading?.getBoundingClientRect().top - top;
    pin();
    const expanded = expand.getAttribute('aria-pressed') !== 'true';
    if (expanded) restoredRect = panel.getBoundingClientRect();
    setExpanded(panel, expanded);
    if (!expanded && restoredRect) {
      panel.style.width = restoredRect.width + 'px';
      panel.style.height = restoredRect.height + 'px';
      setWindowPosition(panel, view, restoredRect.left, restoredRect.top);
    }
    clampPosition();
    if (leading && Number.isFinite(offset) && body.scrollTop > 0) {
      body.scrollTop += leading.getBoundingClientRect().top - body.getBoundingClientRect().top - offset;
    }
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
    if (pinned === value) return;
    const rect = panel.getBoundingClientRect();
    pinned = value;
    panel.classList.toggle('is-pinned', value);
    pinButton.setAttribute('aria-pressed', String(value));
    pinButton.textContent = value ? 'Unpin' : 'Pin';
    pinButton.title = value ? 'Return to the article link' : 'Keep preview open';
    clearTimeout(timer);
    if (!active || panel.hidden) return;
    if (value) {
      // Freeze the anchored geometry before the browser releases the anchor.
      panel.classList.remove('is-anchored');
      panel.style.width = rect.width + 'px';
      panel.style.height = rect.height + 'px';
      setWindowPosition(panel, view, rect.left, rect.top);
    } else {
      setExpanded(panel, false);
      position(active.link);
    }
  }

  function hide(restoreFocus = false) {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
    const previous = active;
    active = undefined;
    previous?.button.setAttribute('aria-expanded', 'false');
    if (previous && !panel.hidden) {
      const rect = panel.getBoundingClientRect();
      panel.classList.remove('is-anchored');
      panel.style.width = rect.width + 'px';
      panel.style.height = rect.height + 'px';
      setWindowPosition(panel, view, rect.left, rect.top);
    }
    previous?.link.removeAttribute('data-preview-active');
    suppressFocus = true;
    if ('hidePopover' in panel && panel.matches(':popover-open')) panel.hidePopover();
    panel.inert = true;
    panel.hidden = true;
    setPinned(false);
    if (restoreFocus && previous) previous.trigger.focus({ preventScroll: true });
    suppressFocus = false;
  }

  function scheduleHide() {
    clearTimeout(timer);
    if (!active || pinned || panel.contains(doc.activeElement)) return;
    timer = setTimeout(() => {
      if (!panel.matches(':hover') && !active?.link.matches(':hover') &&
          !panel.contains(doc.activeElement) && doc.activeElement !== active?.trigger) hide();
    }, 550);
  }

  function position(trigger) {
    const viewportRect = getVisualViewportRect(view);
    panel.style.setProperty('--preview-max-width', Math.max(0, viewportRect.width - 16) + 'px');
    panel.style.setProperty('--preview-max-height', Math.max(0, viewportRect.height - 16) + 'px');
    const anchorRect = trigger.getBoundingClientRect();
    // Use native anchor positioning where it fits, otherwise use the shared utility.
    if (tryNativeAnchor(panel, view, anchorRect, viewportRect)) return;
    panel.classList.remove('is-anchored');
    const { x, y } = computeSafeFloatingPosition({
      anchorRect,
      floatingRect: panel.getBoundingClientRect(),
      viewportRect,
      gap: 6,
    });
    setWindowPosition(panel, view, x, y);
  }

  function reposition() {
    if (!active || pinned || panel.hidden) return;
    position(active.link);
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
    setExpanded(panel, false);
    content.replaceChildren();
    active = { trigger: explicit ? button : link, button, link };
    link.setAttribute('data-preview-active', '');
    button.setAttribute('aria-expanded', 'true');
    title.textContent = entry.title;
    openLink.href = link.href;
    delete body.dataset.eraStyle;
    status.textContent = 'Loading article…';
    panel.inert = false;
    panel.hidden = false;
    if ('showPopover' in panel) panel.showPopover();
    position(link);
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
  const cleanupWindow = installWindowControls(panel, view, listen, () => setPinned(true), reposition);
  listen(view, 'scroll', (event) => {
    if (event.target instanceof Node && !panel.contains(event.target)) reposition();
  }, { capture: true, passive: true });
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
