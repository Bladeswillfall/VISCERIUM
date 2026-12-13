import { readerShortcutFor } from '../../lib/reader/reader-shortcuts.mjs';

function blockedTarget(target) {
  if (!(target instanceof Element)) return true;
  return Boolean(target.closest('input, textarea, select, button, a[href], summary, [contenteditable]:not([contenteditable="false"]), [tabindex], [role="textbox"], [role="combobox"], [role="listbox"], [role="slider"], [role="menu"], [role="application"]'));
}

function activeDialog() {
  return Boolean(document.querySelector('dialog[open], [role="dialog"]:not([hidden]):not([aria-hidden="true"])'));
}

export function installReaderShortcuts() {
  document.addEventListener('keydown', (event) => {
    const enabled = document.documentElement.hasAttribute('data-reader-shortcuts');
    const blocked = blockedTarget(event.target) || activeDialog();
    const shortcut = readerShortcutFor(event, { enabled, blocked });
    if (!shortcut) return;

    if (shortcut.action === 'index') {
      event.preventDefault();
      window.location.assign('/index/');
      return;
    }
    const selector = shortcut.action === 'search'
      ? '[data-codex-search-open]'
      : '[data-reader-settings-trigger]';
    const button = document.querySelector(selector);
    if (!(button instanceof HTMLButtonElement) || button.disabled || !button.getClientRects().length) return;
    event.preventDefault();
    button.click();
  });
}
