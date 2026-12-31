import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import postcss from 'postcss';

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
const stylesPath = 'Site/src/styles/';
const colourOwners = new Set([
  `${stylesPath}color-tokens.css`,
  `${stylesPath}era-styles.css`,
]);
const rawHex = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;

function declarationContext(declaration) {
  const parents = [];
  for (let node = declaration.parent; node && node.type !== 'root'; node = node.parent) {
    parents.unshift(node.type === 'rule' ? node.selector : `@${node.name} ${node.params}`);
  }
  return parents;
}

export function designViolations(css, file) {
  const violations = [];
  postcss.parse(css, { from: file }).walkDecls((declaration) => {
    const { prop, value, important } = declaration;
    const record = (rule) => violations.push({
      rule,
      line: declaration.source.start.line,
      key: JSON.stringify([rule, declarationContext(declaration), prop, value]),
      declaration: `${prop}: ${value}`,
    });
    if (important) record('important');
    if (rawHex.test(value.trim()) && !(colourOwners.has(file) && prop.startsWith('--'))) record('raw-hex');
  });
  return violations;
}

export function introducedViolations(before, after) {
  const counts = new Map();
  for (const { key } of before) counts.set(key, (counts.get(key) ?? 0) + 1);
  return after.filter(({ key }) => {
    const remaining = counts.get(key) ?? 0;
    if (!remaining) return true;
    counts.set(key, remaining - 1);
    return false;
  });
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

export function checkDesign({ root = repositoryRoot, base, inventory = false } = {}) {
  const started = performance.now();
  const files = [...new Set(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', stylesPath], root).split('\0'))]
    .filter((file) => file.endsWith('.css') && existsSync(resolve(root, file)));
  const baseline = inventory ? null : git(['rev-parse', '--verify', `${base ?? 'main'}^{commit}`], root).trim();
  const previousFiles = baseline
    ? new Set(git(['ls-tree', '-r', '--name-only', '-z', baseline, '--', stylesPath], root).split('\0'))
    : new Set();
  let errors = 0;
  let total = 0;
  for (const file of files) {
    const css = readFileSync(resolve(root, file), 'utf8');
    const after = designViolations(css, file);
    total += after.length;
    if (after.length && (inventory || process.env.CI === 'true')) {
      const hex = after.filter(({ rule }) => rule === 'raw-hex').length;
      console.log(`${file}: ${hex} raw-hex, ${after.length - hex} important`);
    }
    if (inventory) continue;
    const previous = previousFiles.has(file) ? git(['show', `${baseline}:${file}`], root) : '';
    if (previous === css) continue;
    const before = designViolations(previous, file);
    for (const violation of introducedViolations(before, after)) {
      console.error(`${file}:${violation.line}: ${violation.rule}: ${violation.declaration}`);
      errors++;
    }
  }
  console.log(`Design check: ${files.length} stylesheets, ${total} findings, ${errors} new violations (${Math.round(performance.now() - started)} ms).`);
  return errors === 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { base: { type: 'string' }, inventory: { type: 'boolean' } } });
  // The PR workflow checks out the merge commit. Its first parent is the trusted base.
  const base = values.base ?? (process.env.GITHUB_EVENT_NAME === 'pull_request' ? 'HEAD^1' : 'main');
  if (!checkDesign({ base, inventory: values.inventory })) process.exitCode = 1;
}
