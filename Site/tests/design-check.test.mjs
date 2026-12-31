import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkDesign, designViolations, introducedViolations, sourceViolations, createValueInventory, scanDesignSource, resolveDesignFindings } from '../scripts/check-design.mjs';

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
    ['inline-style', 5], ['inline-style', 6], ['dynamic-inline-style', 7], ['important', 9], ['raw-hex', 9],
  ]);
});


test('rejects literal colour functions and names but preserves semantic calculations and system colours', () => {
  const css = '.a { color: rebeccapurple; background: linear-gradient(rgb(1 2 3), hsl(20 30% 40%)); border: 1px solid red; box-shadow: 0 0 2px oklch(.5 .1 40); outline-color: CanvasText; fill: currentColor; stroke: transparent; background-color: color-mix(in srgb, var(--accent), transparent); color: oklch(from var(--accent) l c h / .5); font-family: Red; animation-name: red; }';
  assert.deepEqual(findings(css).map(({ rule }) => rule), [
    'raw-colour-name', 'raw-colour-function', 'raw-colour-name', 'raw-colour-function',
  ]);
  assert.deepEqual(findings('.a { color: rgb(from red r g b); }').map(({ rule }) => rule), ['raw-colour-name']);
  assert.deepEqual(findings('.a { color: var(--accent, red); }').map(({ rule }) => rule), ['raw-colour-name']);
  assert.deepEqual(designViolations(':root { --base: oklch(.5 .1 40); --alt: red; }', 'Site/src/styles/color-tokens.css'), []);
});

test('inventories repeated presentation values across CSS and Astro without counting token usages or resets', () => {
  const inventory = createValueInventory();
  sourceViolations('.a { padding: 8px; margin: 0; font-size: var(--size); border-radius: 8px; }', file, { onDeclaration: inventory.record });
  sourceViolations('<style>.b { padding: 8px; border-radius: 8px; margin: 0; font-size: var(--size); }</style>', 'Site/src/components/Example.astro', { onDeclaration: inventory.record });
  assert.deepEqual(inventory.summary(), {
    spacing: [{ group: 'spacing', prop: 'padding', value: '8px', count: 2, files: 2 }],
    typography: [],
    radius: [{ group: 'radius', prop: 'border-radius', value: '8px', count: 2, files: 2 }],
    shadow: [],
  });
});


test('requires the existing spacing scale and pill radius for exact shared values', () => {
  const result = findings('.a { gap: .5rem; row-gap: 0.75rem; column-gap: 1rem; gap: 1.5rem; border-radius: 999px; gap: .45rem; border-radius: 50%; gap: var(--codex-space-sm); border-radius: var(--codex-radius-pill, 999px); }');
  assert.deepEqual(result.map(({ rule, suggestion }) => [rule, suggestion]), [
    ['shared-value', '--codex-space-sm'],
    ['shared-value', '--codex-space-md'],
    ['shared-value', '--codex-space-lg'],
    ['shared-value', '--codex-space-xl'],
    ['shared-value', '--codex-radius-pill'],
  ]);
});


test('grandfathers existing calculated style attributes but rejects added or modified expressions', () => {
  const path = 'Site/src/components/Example.astro';
  const markup = '<div class="marker" style={position}></div>';
  const before = sourceViolations(markup, path);
  assert.equal(before.length, 1);
  assert.equal(before[0].rule, 'dynamic-inline-style');
  assert.deepEqual(introducedViolations(before, sourceViolations('\n' + markup, path)), []);
  assert.equal(introducedViolations(before, sourceViolations(markup + markup, path)).length, 1);
  assert.equal(introducedViolations(before, sourceViolations(markup.replace('position', 'otherPosition'), path)).length, 1);
  assert.equal(introducedViolations(before, sourceViolations(markup.replace('marker', 'panel'), path)).length, 1);
});


test('checks Codex token names across CSS and Astro snapshots, including deleted owners', () => {
  const owner = 'Site/src/styles/tokens.css';
  const consumer = 'Site/src/components/Example.astro';
  const usage = scanDesignSource([
    '<div></div>',
    '<style>',
    '  .x { gap: var(--codex-space-sm); color: var(--codex-text, var(--codex-missing)); }',
    '  .y { content: "var(--codex-quoted)"; width: var(--external-size); }',
    '</style>',
  ].join('\n'), consumer);
  const definitions = scanDesignSource(':root { --codex-space-sm: .5rem; --codex-text: currentColor; }', owner);
  const before = resolveDesignFindings(new Map([[owner, definitions], [consumer, usage]])).get(consumer);
  assert.deepEqual(before.map(({ rule, token, line }) => [rule, token, line]), [
    ['undefined-token', '--codex-missing', 3],
  ]);
  const after = resolveDesignFindings(new Map([[consumer, usage]])).get(consumer);
  assert.deepEqual(introducedViolations(before, after).map(({ token }) => token), [
    '--codex-space-sm', '--codex-text',
  ]);
  assert.deepEqual(introducedViolations(before, before), []);
});


test('keeps reader switches on the closed component interface without banning unrelated HTML', () => {
  const owner = 'Site/src/components/reader/ReaderPreferenceSwitch.astro';
  const page = 'Site/src/components/reader/ReaderSettings.astro';
  const raw = '<input type="checkbox" data-reader-sensitive-toggle />';
  const valid = '<ReaderPreferenceSwitch preference="sensitive" label="Sensitive" description="Hide imagery" />';
  assert.deepEqual(sourceViolations(raw, owner), []);
  assert.deepEqual(sourceViolations(valid + '<button class="existing">Close</button>', page), []);
  assert.deepEqual(sourceViolations(raw, page).map(({ rule }) => rule), ['raw-reader-switch']);
  assert.deepEqual(sourceViolations('<ReaderPreferenceSwitch class:list={classes} {...props} />', page).map(({ rule }) => rule), [
    'reader-switch-prop', 'reader-switch-prop',
  ]);
});


test('inventories repeated token-coloured shadows and ignores font-face descriptors', () => {
  const inventory = createValueInventory();
  sourceViolations('@font-face { font-family: Example; font-weight: 400; } .a { box-shadow: 0 2px 4px var(--shadow); }', file, { onDeclaration: inventory.record });
  sourceViolations('@font-face { font-family: Example; font-weight: 400; } .b { box-shadow: 0 2px 4px var(--shadow); }', 'Site/src/styles/other.css', { onDeclaration: inventory.record });
  assert.deepEqual(inventory.summary(), {
    spacing: [],
    typography: [],
    radius: [],
    shadow: [{ group: 'shadow', prop: 'box-shadow', value: '0 2px 4px var(--shadow)', count: 2, files: 2 }],
  });
});


test('requires shared presentation weights and exact matching UI shadows', () => {
  const css = '@font-face { font-family: Example; font-weight: 400; } .a { font-weight: 400; } .b { font-weight: 500; } .c { font-weight: 600; } .d { font-weight: 700; } .e { font-weight: 800; } .f { font-weight: 650; box-shadow: 0 .8rem 2rem var(--codex-shadow-color); } .g { box-shadow: 0 .8rem 2rem color-mix(in oklch, var(--codex-shadow-color) 45%, transparent); } .h { font-weight: var(--codex-weight-bold); box-shadow: var(--codex-shadow-tooltip); } .i { box-shadow: inset 2px 0 0 var(--sl-color-accent-high); } .j { box-shadow: var(--codex-shadow-sidebar-current); }';
  assert.deepEqual(findings(css).map(({ rule, suggestion }) => [rule, suggestion]), [
    ['shared-value', '--codex-weight-regular'],
    ['shared-value', '--codex-weight-medium'],
    ['shared-value', '--codex-weight-semibold'],
    ['shared-value', '--codex-weight-bold'],
    ['shared-value', '--codex-weight-extrabold'],
    ['shared-value', '--codex-shadow-tooltip'],
    ['shared-value', '--codex-shadow-search-results'],
    ['shared-value', '--codex-shadow-sidebar-current'],
  ]);
});


test('keeps theme radio options on their closed component interface', () => {
  const owner = 'Site/src/components/reader/ReaderThemeOption.astro';
  const page = 'Site/src/components/reader/ReaderSettings.astro';
  const raw = '<input type="radio" name="reader-theme" value="auto" data-reader-theme-option />';
  assert.deepEqual(sourceViolations(raw, owner), []);
  assert.deepEqual(sourceViolations('<ReaderThemeOption theme="auto" />', page), []);
  assert.deepEqual(sourceViolations(raw, page).map(({ rule }) => rule), ['raw-reader-theme']);
  assert.deepEqual(sourceViolations('<ReaderThemeOption theme="auto" class="other" {...props} />', page).map(({ rule }) => rule), [
    'reader-theme-prop', 'reader-theme-prop',
  ]);
});


test('keeps exploration focus controls on their shared component interface', () => {
  const owner = 'Site/src/components/ExplorationFocusButton.astro';
  const page = 'Site/src/components/maps/WorldMap.astro';
  const raw = '<button data-exploration-focus-toggle><span data-exploration-focus-label>Focus</span></button>';
  assert.deepEqual(sourceViolations(raw, owner), []);
  assert.deepEqual(sourceViolations('<ExplorationFocusButton />', page), []);
  assert.deepEqual(sourceViolations(raw, page).map(({ rule }) => rule), ['raw-exploration-focus', 'raw-exploration-focus']);
  assert.deepEqual(sourceViolations('<ExplorationFocusButton class="other" {...props} />', page).map(({ rule }) => rule), [
    'exploration-focus-prop', 'exploration-focus-prop',
  ]);
});


test('keeps fixed shared scales in their owners without banning specialist variables', () => {
  const css = '.a { --codex-space-sm: 2rem; --codex-weight-bold: 500; --codex-radius-control: 2px; --codex-shadow-sidebar-current: none; --local-geometry: 2rem; }';
  assert.deepEqual(findings(css).map(({ rule }) => rule), Array(4).fill('shared-token-owner'));
  assert.deepEqual(designViolations(':root { --codex-space-sm: .5rem; --codex-radius-control: .5rem; --codex-shadow-tooltip: none; }', 'Site/src/styles/color-tokens.css'), []);
  assert.deepEqual(designViolations('html { --codex-weight-bold: 700; }', 'Site/src/styles/typography.css'), []);
  assert.deepEqual(designViolations('.sidebar-content { --codex-shadow-sidebar-current: none; }', 'Site/src/styles/navigation.css'), []);
  assert.deepEqual(sourceViolations('<style>.a { --codex-space-sm: 2rem; }</style>', 'Site/src/components/Example.astro').map(({ rule }) => rule), ['shared-token-owner']);
});

test('the Git-based design gate rejects deleted token definitions and new untracked styles', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'viscerium-design-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  git('init', '-q');
  git('config', 'user.name', 'Design test');
  git('config', 'user.email', 'design-test@example.invalid');
  const styles = join(root, 'Site', 'src', 'styles');
  mkdirSync(styles, { recursive: true });
  const owner = join(styles, 'color-tokens.css');
  const consumer = join(styles, 'consumer.css');
  writeFileSync(owner, ':root { --codex-space-sm: .5rem; }');
  writeFileSync(consumer, '.a { gap: var(--codex-space-sm); }');
  git('add', '.');
  git('commit', '-qm', 'Baseline');
  assert.equal(checkDesign({ root, base: 'HEAD' }), true);
  rmSync(owner);
  assert.equal(checkDesign({ root, base: 'HEAD' }), false);
  writeFileSync(owner, ':root { --codex-space-sm: .5rem; }');
  const untracked = join(styles, 'new.css');
  writeFileSync(untracked, '.b { --codex-space-sm: 2rem; }');
  assert.equal(checkDesign({ root, base: 'HEAD' }), false);
  const output = t.mock.method(console, 'log', () => {});
  assert.equal(checkDesign({ root, inventory: true, details: true }), true);
  assert.ok(output.mock.calls.some(({ arguments: args }) => args[0] === 'Site/src/styles/new.css:1: shared-token-owner: --codex-space-sm: 2rem'));
  output.mock.restore();
  writeFileSync(untracked, '.b { gap: var(--codex-space-sm); }');
  assert.equal(checkDesign({ root, base: 'HEAD' }), true);
});
