import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import matter from 'gray-matter';

const source = readFileSync(new URL('../../Tools/obsidian-viscerium-creator-tools/src/main.js', import.meta.url), 'utf8');

function reviewHarness(initial) {
  class Base { constructor(app) { this.app = app; } }
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module,
    require: () => ({
      ItemView: Base, Modal: Base, Notice: Base, Plugin: Base, Setting: Base, SuggestModal: Base, TFile: Base,
      normalizePath: (value) => value,
      getFrontMatterInfo(markdown) {
        const parsed = matter(markdown);
        return {
          exists: markdown.startsWith('---\n'),
          frontmatter: parsed.matter,
          contentStart: markdown.length - parsed.content.length,
        };
      },
      parseYaml: matter.engines.yaml.parse,
      stringifyYaml: matter.engines.yaml.stringify,
    }),
    console, setTimeout, clearTimeout,
  });
  let markdown = initial;
  let pending = Promise.resolve();
  const vault = {
    process(_file, transform) {
      const operation = pending.then(() => {
        markdown = transform(markdown);
        return markdown;
      });
      pending = operation.catch(() => {});
      return operation;
    },
  };
  const plugin = new module.exports({ vault });
  plugin.isWorldAnvilImport = () => true;
  plugin.syncingImportIssues = new Set();
  return { plugin, vault, read: () => markdown };
}

const review = `---
title: Existing article
import_issues:
  - needs-era
  - missing-inline-assets
  - unrelated-issue
custom:
  keep: true
---
Original prose.
<!-- worldanvil-migration-review:start -->
- [ ] Place this import in the correct VISCERIUM era.
- [ ] Resolve legacy inline image references.
<!-- worldanvil-migration-review:end -->
`;

test('concurrent review toggles keep both checks, their issue mirror, and unrelated edits', async () => {
  const harness = reviewHarness(review);
  const file = { path: 'Drafts/import.md' };
  await Promise.all([
    harness.plugin.toggleImportReviewTask(file, 0, true),
    harness.plugin.toggleImportReviewTask(file, 1, true),
    harness.vault.process(file, (markdown) => markdown.replace('Original prose.', 'Edited prose.\nAn added paragraph.')),
    harness.plugin.syncImportIssueMirror(file),
  ]);
  const parsed = matter(harness.read());
  assert.equal((parsed.content.match(/^- \[x\]/gm) ?? []).length, 2);
  assert.deepEqual(parsed.data.import_issues, ['unrelated-issue']);
  assert.equal(parsed.data.title, 'Existing article');
  assert.deepEqual(parsed.data.custom, { keep: true });
  assert.match(parsed.content, /Edited prose\.\nAn added paragraph\./);

  await Promise.all([
    harness.plugin.toggleImportReviewTask(file, 0, false),
    harness.plugin.toggleImportReviewTask(file, 1, false),
  ]);
  assert.deepEqual(new Set(matter(harness.read()).data.import_issues), new Set(['unrelated-issue', 'needs-era', 'missing-inline-assets']));
});

test('unchanged issue mirrors preserve frontmatter bytes and unmapped tasks do not add metadata', async () => {
  const harness = reviewHarness(review);
  assert.equal(await harness.plugin.syncImportIssueMirror({ path: 'Drafts/import.md' }), false);
  assert.equal(harness.read(), review);

  const unmapped = review
    .replace(/import_issues:\n(?:  - .*\n)+/, '')
    .replace('Place this import in the correct VISCERIUM era.', 'Check this custom task.')
    .replace('Resolve legacy inline image references.', 'Check this other custom task.');
  const custom = reviewHarness(unmapped);
  await custom.plugin.toggleImportReviewTask({ path: 'Drafts/import.md' }, 0, true);
  assert.equal(custom.read(), unmapped.replace('- [ ] Check this custom task.', '- [x] Check this custom task.'));
  assert.equal(Object.hasOwn(matter(custom.read()).data, 'import_issues'), false);
});

test('invalid frontmatter aborts a review write without discarding the original note', async () => {
  const invalid = review.replace('title: Existing article', 'title: [invalid');
  const harness = reviewHarness(invalid);
  await assert.rejects(harness.plugin.toggleImportReviewTask({ path: 'Drafts/import.md' }, 0, true));
  assert.equal(harness.read(), invalid);
});
