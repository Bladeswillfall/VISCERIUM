import test from 'node:test';
import assert from 'node:assert/strict';
import { readerShortcutFor, readerShortcuts } from '../src/lib/reader/reader-shortcuts.mjs';

test('single-key shortcuts are opt-in and ignore modified or blocked events', () => {
  for (const shortcut of readerShortcuts) {
    const event = { key: shortcut.key };
    assert.equal(readerShortcutFor(event), undefined);
    assert.equal(readerShortcutFor(event, { enabled: true }), shortcut);
    assert.equal(readerShortcutFor(event, { enabled: true, blocked: true }), undefined);
    for (const flag of ['defaultPrevented', 'isComposing', 'repeat', 'ctrlKey', 'metaKey', 'altKey']) {
      assert.equal(readerShortcutFor({ ...event, [flag]: true }, { enabled: true }), undefined);
    }
  }
  assert.equal(readerShortcutFor({ key: 'x' }, { enabled: true }), undefined);
});

test('Shift may produce a slash on international layouts without enabling other modified shortcuts', () => {
  const event = { key: '/', code: 'Digit7', shiftKey: true };
  assert.equal(readerShortcutFor(event, { enabled: true })?.action, 'search');
  assert.equal(readerShortcutFor(event), undefined);
  assert.equal(readerShortcutFor(event, { enabled: true, blocked: true }), undefined);
  for (const flag of ['defaultPrevented', 'isComposing', 'repeat', 'ctrlKey', 'metaKey', 'altKey']) {
    assert.equal(readerShortcutFor({ ...event, [flag]: true }, { enabled: true }), undefined);
  }
  for (const key of ['i', 'I', 's', 'S', '?', '7']) {
    assert.equal(readerShortcutFor({ key, shiftKey: true }, { enabled: true }), undefined);
  }
});
