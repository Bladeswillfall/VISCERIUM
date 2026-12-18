import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { ESLint } from 'eslint';
import astro from 'eslint-plugin-astro';
import tsParser from '@typescript-eslint/parser';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { isMainModule } from './script-entry.mjs';

const MAX_COMPLEXITY = 20;
// Freeze existing debt; lower ceilings when simplifying a hotspot, never raise them.
const LEGACY_COMPLEXITY_CEILINGS = new Map([
  ['Services/comment-gateway/src/server.mjs', 22],
  ['Services/comment-gateway/src/unicode-policy.mjs', 23],
  ['Site/scripts/generate-map-data.mjs', 43],
  ['Site/scripts/integrate-worldanvil-import.mjs', 22],
  ['Site/scripts/normalise-worldanvil-sidebars.mjs', 23],
  ['Site/scripts/sync-public-notes.mjs', 28],
  ['Site/sidebar.mjs', 21],
  ['Site/src/components/IonSidebarSublist.astro', 30],
  ['Site/src/components/StorytellerSwitcher.astro', 22],
  ['Site/src/components/maps/WorldMap.astro', 51],
  ['Site/src/lib/timeline/compiler.mjs', 30],
  ['Site/src/lib/timeline/renderer.mjs', 25],
  ['Site/src/scripts/codex-shell.js', 33],
  ['Site/tests/browser/sidebar-editorial-hierarchy.spec.mjs', 32],
  ['Site/tests/browser/timeline-chronicle.spec.mjs', 26],
  ['Site/tests/browser/timeline-tooltip.spec.mjs', 23],
  ['Tools/obsidian-viscerium-creator-tools/src/main.js', 24],
  ['Tools/obsidian-viscerium-image-tools/src/main.js', 22],
  ['Tools/obsidian-viscerium-layout-tools/src/main.js', 21],
]);

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(siteRoot, '..');

const complexityConfig = [
  ...astro.configs.base,
  {
    files: ['**/*.{js,mjs,cjs,ts,astro}'],
    rules: {
      complexity: ['error', MAX_COMPLEXITY],
      'no-debugger': 'error',
      'no-dupe-args': 'error',
      'no-duplicate-case': 'error',
      'no-unreachable': 'error',
    },
  },
  { files: ['**/*.ts'], languageOptions: { parser: tsParser } },
  {
    files: ['**/*.astro'],
    processor: 'astro/client-side-ts',
    languageOptions: { parserOptions: { parser: tsParser } },
  },
  ...[...LEGACY_COMPLEXITY_CEILINGS].map(([file, ceiling]) => ({
    files: [file, `${file}/**`], rules: { complexity: ['error', ceiling] },
  })),
];

export const complexityLinter = new ESLint({
  cwd: repoRoot, overrideConfigFile: true, overrideConfig: complexityConfig,
  allowInlineConfig: false,
});

export async function runComplexityCheck() {
  const git = spawnSync('git', [
    'ls-files', '-z', '--',
    ':(glob)**/*.js', ':(glob)**/*.mjs', ':(glob)**/*.cjs', ':(glob)**/*.ts', ':(glob)**/*.astro',
  ], { cwd: repoRoot, encoding: 'utf8' });
  if (git.error) throw git.error;
  if (git.status !== 0) throw new Error(git.stderr.trim() || 'git ls-files failed');

  const files = git.stdout.split('\0').filter((file) => file
    && existsSync(path.join(repoRoot, file))
    && !file.endsWith('.d.ts')
    && !file.includes('/dist/')
    && !file.startsWith('Vault/.obsidian/plugins/')
    && !file.startsWith('Vault/System/Views/'));
  const results = await complexityLinter.lintFiles(files);
  const formatter = await complexityLinter.loadFormatter('stylish');
  const output = formatter.format(results);
  if (output) console.log(output);
  if (results.some((result) => result.errorCount > 0)) return false;
  console.log(`Complexity guard checked ${files.length} tracked JavaScript, TypeScript and Astro files at max ${MAX_COMPLEXITY} (${LEGACY_COMPLEXITY_CEILINGS.size} bounded legacy exceptions).`);
  return true;
}

if (isMainModule(import.meta.url) && !await runComplexityCheck()) process.exitCode = 1;
