import test from 'node:test';
import assert from 'node:assert/strict';
import { readerShortcutFor, readerShortcuts } from '../src/lib/reader-shortcuts.mjs';

test('single-key shortcuts are opt-in and ignore modified or blocked events', () => {
  for (const shortcut of readerShortcuts) {
    const event = { key: shortcut.key };
    assert.equal(readerShortcutFor(event), undefined);
    assert.equal(readerShortcutFor(event, { enabled: true }), shortcut);
    assert.equal(readerShortcutFor(event, { enabled: true, blocked: true }), undefined);
    for (const flag of ['defaultPrevented', 'isComposing', 'repeat', 'ctrlKey', 'metaKey', 'altKey', 'shiftKey']) {
      assert.equal(readerShortcutFor({ ...event, [flag]: true }, { enabled: true }), undefined);
    }
  }
  assert.equal(readerShortcutFor({ key: 'x' }, { enabled: true }), undefined);
});
