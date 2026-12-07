import { computeSafeFloatingPosition, getVisualViewportRect } from './floating-position.mjs';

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

export function installArticlePreviews(article, entries) {
  const doc = article.ownerDocument;
  const view = doc.defaultView;
  const links = new Map();
  const buttons = [];
  const events = new AbortController();
  const listen = (target, type, handler, options = {}) =>
    target.addEventListener(type, handler, { ...options, signal: events.signal });
  const tooltip = doc.createElement('div');
  tooltip.id = 'codex-article-preview';
  tooltip.className = 'codex-article-preview';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  let active;
  let previousDescription;
  let timer;

  const position = () => {
    if (!active || tooltip.hidden) return;
    const { x, y } = computeSafeFloatingPosition({
      anchorRect: active.getBoundingClientRect(),
      floatingRect: tooltip.getBoundingClientRect(),
      viewportRect: getVisualViewportRect(view),
      gap: 6,
    });
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  };

  const hide = () => {
    clearTimeout(timer);
    if (active) {
      if (previousDescription === null) active.removeAttribute('aria-describedby');
      else active.setAttribute('aria-describedby', previousDescription);
      if (active.tagName === 'BUTTON') active.setAttribute('aria-expanded', 'false');
    }
    active = undefined;
    tooltip.hidden = true;
  };
  const scheduleHide = () => {
    clearTimeout(timer);
    timer = setTimeout(hide, 180);
  };
  const show = (trigger, entry) => {
    clearTimeout(timer);
    if (active === trigger && !tooltip.hidden) return;
    hide();
    active = trigger;
    previousDescription = trigger.getAttribute('aria-describedby');
    trigger.setAttribute('aria-describedby', [previousDescription, tooltip.id].filter(Boolean).join(' '));
    if (trigger.tagName === 'BUTTON') trigger.setAttribute('aria-expanded', 'true');
    const title = doc.createElement('strong');
    title.textContent = entry.title;
    const meta = doc.createElement('small');
    meta.textContent = [entry.era, entry.category].filter(Boolean).join(' · ');
    const description = doc.createElement('span');
    description.textContent = entry.description;
    tooltip.replaceChildren(title, ...(meta.textContent ? [meta] : []), description);
    tooltip.hidden = false;
    position();
  };

  for (const link of article.querySelectorAll('a[href]')) {
    if (!link.textContent.trim() || link.querySelector('img, svg') || link.hasAttribute('download')) continue;
    const route = previewRoute(link.getAttribute('href'), view.location.href);
    const entry = route && Object.hasOwn(entries, route) ? entries[route] : undefined;
    if (!entry) continue;
    links.set(link, entry);
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'codex-article-preview-trigger';
    button.textContent = 'ⓘ';
    button.setAttribute('aria-label', 'Preview ' + entry.title);
    button.setAttribute('aria-expanded', 'false');
    link.after(button);
    buttons.push(button);
    listen(button, 'click', () => active === button ? hide() : show(button, entry));
  }
  if (!links.size) return () => events.abort();
  doc.body.append(tooltip);
  for (const [link, entry] of links) {
    listen(link, 'pointerenter', (event) => {
      if (event.pointerType !== 'touch') show(link, entry);
    });
    listen(link, 'pointerleave', () => {
      if (active === link && doc.activeElement !== link) scheduleHide();
    });
    listen(link, 'focus', () => show(link, entry));
    listen(link, 'blur', () => { if (active === link) scheduleHide(); });
  }
  listen(tooltip, 'pointerenter', () => clearTimeout(timer));
  listen(tooltip, 'pointerleave', () => {
    if (doc.activeElement !== active) scheduleHide();
  });
  listen(doc, 'keydown', (event) => {
    if (event.key === 'Escape' && active) hide();
  });
  listen(doc, 'pointerdown', (event) => {
    if (active && !active.contains(event.target) && !tooltip.contains(event.target)) hide();
  });
  listen(view, 'scroll', position, { capture: true, passive: true });
  listen(view, 'resize', position);
  return () => {
    hide();
    events.abort();
    tooltip.remove();
    buttons.forEach((button) => button.remove());
  };
}
