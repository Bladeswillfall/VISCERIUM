import assert from 'node:assert/strict';
import { test } from 'node:test';
import { designViolations, introducedViolations, sourceViolations } from '../scripts/check-design.mjs';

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


test('finds hexadecimal colours in compound values but not URLs, comments or strings', () => {
  const css = '.a { border: 1px solid #abc; box-shadow: 0 0 1rem #0008; background: linear-gradient(#123456, var(--surface)); color: var(--accent, #aabbccdd); mask: url(#abc); content: "#abc"; }';
  assert.deepEqual(findings(css).map(({ declaration }) => declaration), [
    'border: 1px solid #abc',
    'box-shadow: 0 0 1rem #0008',
    'background: linear-gradient(#123456, var(--surface))',
    'color: var(--accent, #aabbccdd)',
  ]);
});

test('checks actual Astro styles and literal style attributes without treating scripts or comments as markup', () => {
  const source = [
    '---',
    'const size = 12;',
    '---',
    '<!-- <style>.x { color: #fff; }</style> -->',
    '<div style="color: #abc"></div>',
    '<div style={\'padding: 2px\'}></div>',
    '<div style={`width: ${size}px`}></div>',
    '<style is:global>',
    '  .x { border: 1px solid #abc !important; }',
    '</style>',
    '<script>console.log("<style>");</script>',
  ].join('\n');
  const result = sourceViolations(source, 'Site/src/components/Example.astro');
  assert.deepEqual(result.map(({ rule, line }) => [rule, line]), [
    ['inline-style', 5], ['inline-style', 6], ['important', 9], ['raw-hex', 9],
  ]);
});
