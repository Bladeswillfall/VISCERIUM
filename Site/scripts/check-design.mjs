import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import postcss from 'postcss';
import { tokenize, tokenTypes, ident, lexer } from 'css-tree';
import { parseTemplate } from 'astro-eslint-parser';

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
const sourcePath = 'Site/src/';
const stylesPath = `${sourcePath}styles/`;
const colourOwners = new Set([
  `${stylesPath}color-tokens.css`,
  `${stylesPath}era-styles.css`,
]);
const rawHex = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;

const colourFunctions = new Set(['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'device-cmyk']);
const colourProperties = /(?:^--|color$|^background(?:-|$)|^border(?:-|$)|^outline(?:-|$)|^(?:box|text)-shadow$|^(?:fill|stroke|filter|mask|caret|column-rule|text-decoration|text-emphasis)(?:-|$)|^-webkit-text-(?:stroke|fill)(?:-|$))/i;

function colourRules(prop, value) {
  const rules = new Set();
  let pendingFunction = false;
  tokenize(value, (type, start, end) => {
    if (type === tokenTypes.WhiteSpace || type === tokenTypes.Comment) return;
    const token = value.slice(start, end);
    const name = ident.decode(token).toLowerCase();
    if (pendingFunction && !(type === tokenTypes.Ident && name === 'from')) rules.add('raw-colour-function');
    pendingFunction = type === tokenTypes.Function && colourFunctions.has(name.slice(0, -1));
    if (type === tokenTypes.Hash && rawHex.test('#' + ident.decode(token.slice(1)))) rules.add('raw-hex');
    if (type === tokenTypes.Ident && colourProperties.test(prop) && lexer.matchType('named-color', name).matched) {
      rules.add('raw-colour-name');
    }
  });
  if (pendingFunction) rules.add('raw-colour-function');
  return rules;
}

// Only enforce values that already have a shared role and an exact equivalent.
const sharedGapTokens = new Map([
  [0.5, '--codex-space-sm'],
  [0.75, '--codex-space-md'],
  [1, '--codex-space-lg'],
  [1.5, '--codex-space-xl'],
]);

const sharedWeightTokens = new Map([
  ['400', '--codex-weight-regular'],
  ['500', '--codex-weight-medium'],
  ['600', '--codex-weight-semibold'],
  ['700', '--codex-weight-bold'],
  ['800', '--codex-weight-extrabold'],
]);

const sharedShadowTokens = new Map([
  ['0 .8rem 2rem color-mix(in oklch, var(--codex-shadow-color) 45%, transparent)', '--codex-shadow-search-results'],
  ['0 .8rem 2rem var(--codex-shadow-color)', '--codex-shadow-tooltip'],
  ['inset 2px 0 0 var(--sl-color-accent-high)', '--codex-shadow-sidebar-current'],
]);

// Fixed shared scales must be defined by their existing stylesheet owners.
const sharedTokenOwners = new Map([
  ...[...sharedGapTokens.values(), '--codex-radius', '--codex-radius-lg', '--codex-radius-control', '--codex-radius-pill',
    '--codex-shadow-tooltip', '--codex-shadow-search-results'].map((token) => [token, stylesPath + 'color-tokens.css']),
  ...[...sharedWeightTokens.values()].map((token) => [token, stylesPath + 'typography.css']),
  ['--codex-shadow-sidebar-current', stylesPath + 'navigation.css'],
]);

function isFontFace({ parent }) {
  return parent?.type === 'atrule' && parent.name === 'font-face';
}

function sharedValueToken({ prop, value, parent }) {
  const normalized = value.trim().toLowerCase();
  if (prop === 'font-weight' && !isFontFace({ parent })) return sharedWeightTokens.get(normalized);
  if (prop === 'box-shadow') return sharedShadowTokens.get(value.trim());
  if (prop === 'border-radius' && normalized === '999px') return '--codex-radius-pill';
  if (!/^(?:gap|row-gap|column-gap)$/.test(prop) || !/^(?:\d+\.?\d*|\.\d+)rem$/.test(normalized)) return undefined;
  return sharedGapTokens.get(Number.parseFloat(normalized));
}

const valueGroups = [
  ['spacing', /^(?:margin|padding)(?:-|$)|^(?:(?:row|column)-)?gap$/],
  ['typography', /^(?:font(?:-family|-size|-weight|-style)?$|line-height$|letter-spacing$)/],
  ['radius', /^border(?:-[a-z]+)*-radius$/],
  ['shadow', /^(?:box|text)-shadow$/],
];

export function createValueInventory() {
  const values = new Map();
  return {
    record({ prop, value, parent }, file) {
      if (isFontFace({ parent })) return;
      const group = valueGroups.find(([, pattern]) => pattern.test(prop))?.[0];
      if (!group || /^var\(--[\w-]+\)$/.test(value.trim()) || (group !== 'shadow' && /\bvar\s*\(/i.test(value)) || /^(?:0(?:px|rem|em)?|none|auto|normal|inherit|initial|unset|revert(?:-layer)?)$/i.test(value.trim())) return;
      const key = JSON.stringify([group, prop, value]);
      const entry = values.get(key) ?? { group, prop, value, count: 0, files: new Set() };
      entry.count++;
      entry.files.add(file);
      values.set(key, entry);
    },
    summary() {
      return Object.fromEntries(valueGroups.map(([group]) => [group, [...values.values()]
        .filter((entry) => entry.group === group && entry.count > 1)
        .sort((a, b) => b.count - a.count || a.prop.localeCompare(b.prop) || a.value.localeCompare(b.value))
        .slice(0, 8)
        .map(({ files, ...entry }) => ({ ...entry, files: files.size }))]));
    },
  };
}

function declarationContext(declaration) {
  const parents = [];
  for (let node = declaration.parent; node && node.type !== 'root'; node = node.parent) {
    parents.unshift(node.type === 'rule' ? node.selector : `@${node.name} ${node.params}`);
  }
  return parents;
}

export function designViolations(css, file, { context = [], lineOffset = 0, onDeclaration } = {}) {
  const violations = [];
  postcss.parse(css, { from: file }).walkDecls((declaration) => {
    const { prop, value, important } = declaration;
    onDeclaration?.(declaration, file, { context, lineOffset });
    const sharedToken = sharedValueToken(declaration);
    const record = (rule) => violations.push({
      rule,
      line: declaration.source.start.line + lineOffset,
      key: JSON.stringify([rule, context, declarationContext(declaration), prop, value]),
      declaration: `${prop}: ${value}`,
      ...(rule === 'shared-value' ? { suggestion: sharedToken } : {}),
    });
    const owner = sharedTokenOwners.get(ident.decode(prop));
    if (owner && owner !== file) record('shared-token-owner');
    if (important) record('important');
    if (sharedToken) record('shared-value');
    if (!(colourOwners.has(file) && prop.startsWith('--'))) {
      for (const rule of colourRules(prop, value)) record(rule);
    }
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
    const isLiteral = literal?.type === 'Literal' && typeof literal.value === 'string';
    const rule = isLiteral ? 'inline-style' : 'dynamic-inline-style';
    const expression = isLiteral ? literal.value : source.slice(attribute.start, attribute.end);
    const context = openingElement.attributes.filter((item) => ['class', 'id'].includes(item.name?.name))
      .map((item) => source.slice(item.start, item.end));
    violations.push({
      rule,
      line: template.getLocFromIndex(attribute.start).line,
      key: JSON.stringify([rule, tag, context, expression]),
      declaration: source.slice(attribute.start, attribute.end),
    });
  }
  return violations;
}

const controlContracts = [
  {
    tag: 'ReaderPreferenceSwitch',
    owner: sourcePath + 'components/reader/ReaderPreferenceSwitch.astro',
    props: new Set(['preference', 'label', 'description']),
    hooks: new Set(['data-reader-dyslexia-toggle', 'data-reader-previews-toggle', 'data-reader-sensitive-toggle', 'data-reader-shortcuts-toggle']),
    propRule: 'reader-switch-prop',
    hookRule: 'raw-reader-switch',
  },
  {
    tag: 'ReaderThemeOption',
    owner: sourcePath + 'components/reader/ReaderThemeOption.astro',
    props: new Set(['theme']),
    hooks: new Set(['data-reader-theme-option']),
    propRule: 'reader-theme-prop',
    hookRule: 'raw-reader-theme',
  },
  {
    tag: 'ExplorationFocusButton',
    owner: sourcePath + 'components/ExplorationFocusButton.astro',
    props: new Set(),
    hooks: new Set(['data-exploration-focus-toggle', 'data-exploration-focus-label']),
    propRule: 'exploration-focus-prop',
    hookRule: 'raw-exploration-focus',
  },
];

function controlViolations(node, template, source, file, contract) {
  const { openingElement } = node;
  const tag = openingElement.name.name;
  const violations = [];
  for (const attribute of openingElement.attributes) {
    const name = attribute.name?.name;
    const restrictedProp = tag === contract.tag && !contract.props.has(name);
    const rawHook = file !== contract.owner && contract.hooks.has(name);
    if (!restrictedProp && !rawHook) continue;
    const rule = restrictedProp ? contract.propRule : contract.hookRule;
    const declaration = source.slice(attribute.start, attribute.end);
    violations.push({
      rule,
      line: template.getLocFromIndex(attribute.start).line,
      key: JSON.stringify([rule, tag, declaration]),
      declaration,
    });
  }
  return violations;
}

export function sourceViolations(source, file, { onDeclaration } = {}) {
  if (!file.endsWith('.astro')) return designViolations(source, file, { onDeclaration });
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
        onDeclaration,
        lineOffset: template.getLocFromIndex(start).line - 1,
      }));
    }
    violations.push(...inlineStyleViolations(node, template, source));
    for (const contract of controlContracts) {
      violations.push(...controlViolations(node, template, source, file, contract));
    }
  });
  return violations;
}

// CSS custom property names are case-sensitive. Only check the Codex namespace.
function referencedCodexTokens(value) {
  const names = new Set();
  if (!value.includes('(')) return names;
  let variable = false;
  tokenize(value, (type, start, end) => {
    if (type === tokenTypes.WhiteSpace || type === tokenTypes.Comment) return;
    const name = ident.decode(value.slice(start, end));
    if (variable && type === tokenTypes.Ident && name.startsWith('--codex-')) names.add(name);
    variable = type === tokenTypes.Function && name.toLowerCase() === 'var(';
  });
  return names;
}

export function scanDesignSource(source, file, onDeclaration) {
  const definitions = new Set();
  const references = [];
  const violations = sourceViolations(source, file, {
    onDeclaration(declaration, path, { context, lineOffset }) {
      onDeclaration?.(declaration, path);
      const { prop, value } = declaration;
      if (prop.startsWith('--codex-')) definitions.add(prop);
      for (const token of referencedCodexTokens(value)) {
        references.push({
          token,
          rule: 'undefined-token',
          line: declaration.source.start.line + lineOffset,
          key: JSON.stringify(['undefined-token', context, declarationContext(declaration), prop, value, token]),
          declaration: token + ' in ' + prop + ': ' + value,
        });
      }
    },
  });
  return { definitions, references, violations };
}

// ponytail: name resolution is repository-wide, not a CSS cascade simulation.
// If route-local availability needs enforcement, use the actual route CSS graph.
export function resolveDesignFindings(scans) {
  const definitions = new Set();
  for (const scan of scans.values()) {
    for (const token of scan.definitions) definitions.add(token);
  }
  return new Map([...scans].map(([file, { references, violations }]) => [
    file, [...violations, ...references.filter(({ token }) => !definitions.has(token))],
  ]));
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

function reportFileFindings(file, findings, details) {
  if (!findings.length) return;
  if (details) {
    for (const violation of findings) console.log(formatFinding(file, violation));
    return;
  }
  const counts = Object.groupBy(findings, ({ rule }) => rule);
  console.log(`${file}: ${Object.entries(counts).map(([rule, entries]) => `${entries.length} ${rule}`).join(', ')}`);
}

function formatFinding(file, violation) {
  const hint = violation.suggestion ? `; use var(${violation.suggestion})` : '';
  return `${file}:${violation.line}: ${violation.rule}: ${violation.declaration}${hint}`;
}

function reportNewFindings(file, findings) {
  for (const violation of findings) console.error(formatFinding(file, violation));
  return findings.length;
}

function baselineSourceBlobs(baseline, root) {
  if (!baseline) return new Map();
  const entries = git(['ls-tree', '-r', '-z', baseline, '--', sourcePath], root).split('\0').filter(Boolean);
  return new Map(entries.map((entry) => {
    const tab = entry.indexOf('\t');
    return [entry.slice(tab + 1), entry.slice(0, tab).split(' ')[2]];
  }).filter(([file]) => /\.(?:css|astro)$/.test(file)));
}

function blobHash(bytes, format) {
  return createHash(format).update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}

function scanSnapshots(files, previousFiles, { root, baseline, onDeclaration }) {
  const current = new Map();
  const previous = new Map();
  const format = baseline ? git(['rev-parse', '--show-object-format'], root).trim() : null;
  for (const file of files) {
    const bytes = readFileSync(resolve(root, file));
    const source = bytes.toString('utf8');
    const scan = scanDesignSource(source, file, onDeclaration);
    current.set(file, scan);
    if (!previousFiles.has(file)) continue;
    const unchanged = blobHash(bytes, format) === previousFiles.get(file);
    previous.set(file, unchanged ? scan : scanDesignSource(git(['show', `${baseline}:${file}`], root), file));
  }
  for (const file of previousFiles.keys()) {
    if (current.has(file)) continue;
    previous.set(file, scanDesignSource(git(['show', `${baseline}:${file}`], root), file));
  }
  return { current, previous };
}

export function checkDesign({ root = repositoryRoot, base, inventory = false, details = false } = {}) {
  const started = performance.now();
  const files = [...new Set(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', sourcePath], root).split('\0'))]
    .filter((file) => /\.(?:css|astro)$/.test(file) && existsSync(resolve(root, file)));
  const baseline = inventory ? null : git(['rev-parse', '--verify', `${base ?? 'main'}^{commit}`], root).trim();
  const previousFiles = baselineSourceBlobs(baseline, root);
  const values = inventory || process.env.CI === 'true' ? createValueInventory() : null;
  const { current, previous } = scanSnapshots(files, previousFiles, { root, baseline, onDeclaration: values?.record });
  const before = resolveDesignFindings(previous);
  const after = resolveDesignFindings(current);
  let errors = 0;
  let total = 0;
  for (const [file, findings] of after) {
    total += findings.length;
    if (values) reportFileFindings(file, findings, details);
    if (!inventory) errors += reportNewFindings(file, introducedViolations(before.get(file) ?? [], findings));
  }
  if (values) {
    for (const [group, entries] of Object.entries(values.summary())) {
      console.log(`Repeated ${group} values: ${JSON.stringify(entries)}`);
    }
  }
  console.log(`Design check: ${files.length} CSS/Astro files, ${total} findings, ${errors} new violations (${Math.round(performance.now() - started)} ms).`);
  return errors === 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { base: { type: 'string' }, inventory: { type: 'boolean' }, details: { type: 'boolean' } } });
  // The PR workflow checks out the merge commit. Its first parent is the trusted base.
  const base = values.base ?? (process.env.GITHUB_EVENT_NAME === 'pull_request' ? 'HEAD^1' : 'main');
  if (!checkDesign({ base, inventory: values.inventory, details: values.details })) process.exitCode = 1;
}
