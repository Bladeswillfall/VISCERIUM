export const readerShortcuts = Object.freeze([
  { key: '/', label: 'Search the Codex', action: 'search' },
  { key: 'i', label: 'Open Index', action: 'index' },
  { key: 's', label: 'Open reader settings', action: 'settings' },
]);

export function readerShortcutFor(event, { enabled, blocked = false } = {}) {
  if (!enabled || blocked || event.defaultPrevented || event.isComposing || event.repeat
    || event.ctrlKey || event.metaKey || event.altKey
    || (event.shiftKey && event.key !== '/')) return undefined;
  return readerShortcuts.find((shortcut) => shortcut.key === event.key);
}
