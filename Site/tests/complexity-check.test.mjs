import test from 'node:test';
import assert from 'node:assert/strict';
import { complexityLinter } from '../scripts/check-complexity.mjs';

const branches = Array.from({ length: 21 }, (_, index) => `if (value === ${index}) return ${index};`).join('\n');

test('complexity checks cover JavaScript, typed source and both Astro script contexts', async () => {
  const javascript = `function sample(value) { ${branches} return -1; }`;
  const typed = `function sample(value: number): number { ${branches} return -1; }`;
  for (const [filePath, source] of [
    ['Site/tests/complexity-fixture.js', javascript],
    ['Site/tests/complexity-fixture.ts', typed],
    ['Site/tests/complexity-fixture.astro', `---\n${typed}\n---\n<p>Visible content</p>`],
    ['Site/tests/complexity-fixture.astro', `<p>Visible content</p><script>${typed}</script>`],
  ]) {
    const [result] = await complexityLinter.lintText(source, { filePath });
    assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
    assert.ok(result.messages.some((message) => message.ruleId === 'complexity'), filePath);
  }
});

test('inline disables cannot bypass the guard and legacy ceilings remain enforced', async () => {
  const [disabled] = await complexityLinter.lintText(
    `/* eslint-disable */\nfunction sample(value) { ${branches} return -1; }`,
    { filePath: 'Site/tests/complexity-fixture.js' },
  );
  assert.ok(disabled.messages.some((message) => message.ruleId === 'complexity'));

  const [legacy] = await complexityLinter.lintText(
    `function sample(value) { ${branches} if (value > 22) return 1; return -1; }`,
    { filePath: 'Services/comment-gateway/src/server.mjs' },
  );
  assert.ok(legacy.messages.some((message) => message.ruleId === 'complexity' && message.message.includes('Maximum allowed is 22')));

  const [astroLegacy] = await complexityLinter.lintText(
    `<script>function sample(value) { ${branches} return -1; }</script>`,
    { filePath: 'Site/src/components/StorytellerSwitcher.astro' },
  );
  assert.equal(astroLegacy.errorCount, 0, JSON.stringify(astroLegacy.messages));
});
