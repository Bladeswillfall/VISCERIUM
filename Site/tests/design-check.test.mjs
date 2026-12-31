import assert from 'node:assert/strict';
import { test } from 'node:test';
import { designViolations, introducedViolations } from '../scripts/check-design.mjs';

const file = 'Site/src/styles/example.css';
const findings = (css) => designViolations(css, file);

test('rejects new direct hex values and important declarations, not comments or tokens', () => {
  const result = findings('/* color: #fff !important */ .a { color: var(--codex-text-body); background: #1234; padding: 2px !IMPORTANT; }');
  assert.deepEqual(result.map(({ rule }) => rule), ['raw-hex', 'important']);
});

test('colour owners may define raw hex tokens but cannot add raw presentation colours or important declarations', () => {
  for (const name of ['color-tokens.css', 'era-styles.css']) {
    const result = designViolations(':root { --colour: #fff; color: #000 !important; }', `Site/src/styles/${name}`);
    assert.deepEqual(result.map(({ rule }) => rule), ['important', 'raw-hex']);
  }
  assert.deepEqual(findings(':root { --colour: #fff; }').map(({ rule }) => rule), ['raw-hex']);
});

test('legacy declarations are allowed, but added copies, changed values and changed contexts are not', () => {
  const before = findings('.a { color: #fff; }');
  assert.deepEqual(introducedViolations(before, findings('\n.a { color: #fff; }')), []);
  assert.deepEqual(introducedViolations(before, findings('.a { color: var(--codex-text-body); }')), []);
  for (const css of ['.a { color: #fff; color: #fff; }', '.a { color: #000; }', '@media print { .a { color: #fff; } }']) {
    assert.equal(introducedViolations(before, findings(css)).length, 1);
  }
});
