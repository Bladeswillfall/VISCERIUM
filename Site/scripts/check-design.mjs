import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import postcss from 'postcss';
import { tokenize, tokenTypes, ident } from 'css-tree';
import { parseTemplate } from 'astro-eslint-parser';

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
const sourcePath = 'Site/src/';
const stylesPath = `${sourcePath}styles/`;
const colourOwners = new Set([
  `${stylesPath}color-tokens.css`,
  `${stylesPath}era-styles.css`,
]);
const rawHex = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;

function hasRawHex(value) {
  let found = false;
  tokenize(value, (type, start, end) => {
    if (type === tokenTypes.Hash && rawHex.test('#' + ident.decode(value.slice(start + 1, end)))) found = true;
  });
  return found;
}

function declarationContext(declaration) {
  const parents = [];
  for (let node = declaration.parent; node && node.type !== 'root'; node = node.parent) {
    parents.unshift(node.type === 'rule' ? node.selector : `@${node.name} ${node.params}`);
  }
  return parents;
}

export function designViolations(css, file, { context = [], lineOffset = 0 } = {}) {
  const violations = [];
  postcss.parse(css, { from: file }).walkDecls((declaration) => {
    const { prop, value, important } = declaration;
    const record = (rule) => violations.push({
      rule,
      line: declaration.source.start.line + lineOffset,
      key: JSON.stringify([rule, context, declarationContext(declaration), prop, value]),
      declaration: `${prop}: ${value}`,
    });
    if (important) record('important');
    if (hasRawHex(value) && !(colourOwners.has(file) && prop.startsWith('--'))) record('raw-hex');
  });
  return violations;
}

function inlineStyleViolations(node, template, source) {
  const { openingElement } = node;
  const tag = openingElement.name.name;
  const violations = [];
  for (const attribute of openingElement.attributes) {
    if (attribute.type !== 'JSXAttribute' || attribute.name.name !== 'style') continue;
    const value = attribute.value;
    const literal = value?.type === 'Literal' ? value : value?.expression;
    if (literal?.type !== 'Literal' || typeof literal.value !== 'string') continue;
    const context = openingElement.attributes.filter((item) => ['class', 'id'].includes(item.name?.name))
      .map((item) => source.slice(item.start, item.end));
    violations.push({
      rule: 'inline-style',
      line: template.getLocFromIndex(attribute.start).line,
      key: JSON.stringify(['inline-style', tag, context, literal.value]),
      declaration: source.slice(attribute.start, attribute.end),
    });
  }
  return violations;
}

export function sourceViolations(source, file) {
  if (!file.endsWith('.astro')) return designViolations(source, file);
  if (!source.trim()) return [];
  const template = parseTemplate(source);
  const violations = [];
  template.walk(template.result.ast, (node) => {
    if (node.type !== 'JSXElement') return;
    if (node.openingElement.name.name === 'style' && node.closingElement) {
      const start = node.openingElement.end;
      const context = node.openingElement.attributes.map((attribute) => source.slice(attribute.start, attribute.end));
      violations.push(...designViolations(source.slice(start, node.closingElement.start), file, {
        context,
        lineOffset: template.getLocFromIndex(start).line - 1,
      }));
    }
    violations.push(...inlineStyleViolations(node, template, source));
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
  const files = [...new Set(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', sourcePath], root).split('\0'))]
    .filter((file) => /\.(?:css|astro)$/.test(file) && existsSync(resolve(root, file)));
  const baseline = inventory ? null : git(['rev-parse', '--verify', `${base ?? 'main'}^{commit}`], root).trim();
  const previousFiles = baseline
    ? new Set(git(['ls-tree', '-r', '--name-only', '-z', baseline, '--', sourcePath], root).split('\0'))
    : new Set();
  let errors = 0;
  let total = 0;
  for (const file of files) {
    const css = readFileSync(resolve(root, file), 'utf8');
    const after = sourceViolations(css, file);
    total += after.length;
    if (after.length && (inventory || process.env.CI === 'true')) {
      const counts = Object.groupBy(after, ({ rule }) => rule);
      console.log(`${file}: ${Object.entries(counts).map(([rule, entries]) => `${entries.length} ${rule}`).join(', ')}`);
    }
    if (inventory) continue;
    const previous = previousFiles.has(file) ? git(['show', `${baseline}:${file}`], root) : '';
    if (previous === css) continue;
    const before = sourceViolations(previous, file);
    for (const violation of introducedViolations(before, after)) {
      console.error(`${file}:${violation.line}: ${violation.rule}: ${violation.declaration}`);
      errors++;
    }
  }
  console.log(`Design check: ${files.length} CSS/Astro files, ${total} findings, ${errors} new violations (${Math.round(performance.now() - started)} ms).`);
  return errors === 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { base: { type: 'string' }, inventory: { type: 'boolean' } } });
  // The PR workflow checks out the merge commit. Its first parent is the trusted base.
  const base = values.base ?? (process.env.GITHUB_EVENT_NAME === 'pull_request' ? 'HEAD^1' : 'main');
  if (!checkDesign({ base, inventory: values.inventory })) process.exitCode = 1;
}
