import { readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import siteConfig from '../../site.config.mjs';
import { slugToRoute, vaultSourceSlug } from './codex-paths.mjs';
import { pageEra } from './era-context.mjs';
import { unitScaleGlossaryEntries } from './unit-scales.mjs';

const source = matter(readFileSync(path.resolve('../Vault/Glossary.md'), 'utf8')).data.entries;
const loreRoot = path.resolve(siteConfig.loreSourceDir);

const types = new Set(['definition', 'abbreviation', 'pronunciation', 'translation', 'text']);
const eras = new Set(['Universal', 'CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY']);
const nonempty = (value) => typeof value === 'string' && Boolean(value.trim());

export function validateGlossary(entries) {
  if (!Array.isArray(entries)) throw new Error('Glossary must contain an array of variables.');
  const byId = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id)) throw new Error('Invalid glossary variable ID.');
    const { id, term, type, definition, category, era, href } = entry;
    if (byId.has(id)) throw new Error('Duplicate glossary variable: ' + id);
    if (!nonempty(term) || !types.has(type) || !eras.has(era) || !nonempty(category)
      || (type !== 'text' && !nonempty(definition))
      || (definition !== undefined && !nonempty(definition))
      || [entry.pronunciation, entry.phoneticPronunciation, entry.partOfSpeech, entry.syllabification].some((value) => value !== undefined && !nonempty(value))
      || (href !== undefined && (typeof href !== 'string' || !/^\/(?:[a-z0-9][a-z0-9-]*\/)+$/.test(href)))) {
      throw new Error('Invalid glossary variable: ' + id);
    }
    byId.set(id, entry);
  }
  return byId;
}

export function resolveGlossaryArticles(entries, readArticle) {
  if (!Array.isArray(entries)) throw new Error('Glossary must contain an array of variables.');
  return entries.flatMap((entry) => {
    if (!entry?.source) return [entry];
    const data = readArticle(entry.source);
    if (data.status !== 'published' || data.draft) return [];
    const { source, ...rest } = entry;
    return [{
      ...rest,
      term: data.title,
      definition: data.description,
      era: pageEra(data, source) ?? 'Universal',
      pronunciation: data.pronunciation ?? undefined,
      ...(data.phoneticPronunciation != null && { phoneticPronunciation: data.phoneticPronunciation }),
      href: slugToRoute(vaultSourceSlug(source)),
    }];
  });
}

export const glossaryVariables = validateGlossary(resolveGlossaryArticles([...source, ...unitScaleGlossaryEntries], (relative) => {
  const file = path.resolve(loreRoot, relative);
  if (!file.startsWith(loreRoot + path.sep) || !/\.mdx?$/i.test(file)) {
    throw new Error('Invalid glossary article source: ' + relative);
  }
  return matter(readFileSync(file, 'utf8')).data;
}));
export const glossaryEntries = [...glossaryVariables.values()]
  .filter((entry) => entry.definition)
  .sort((a, b) => a.term.localeCompare(b.term, 'en-GB') || a.id.localeCompare(b.id));

/**
 * An explicit Markdown link, [](var:term-id), inserts the canonical term.
 * [Alias](var:term-id) overrides the label, except for reusable text variables.
 * Only parsed link nodes are changed; examples inside code stay intact.
 */
export function glossaryVariablesPlugin() {
  return {
    name: 'codex-glossary-variables',
    link(node, ctx) {
      if (!node.url.startsWith('var:')) return;
      const id = node.url.slice(4);
      const entry = glossaryVariables.get(id);
      if (!entry) throw new Error('Unknown glossary variable "' + id + '" in ' + (ctx.fileURL?.pathname ?? 'Markdown'));
      if (entry.type === 'text') return { type: 'text', value: entry.term };
      return {
        type: 'codexGlossaryTerm',
        children: node.children.length ? node.children : [{ type: 'text', value: entry.term }],
        data: {
          hName: 'a',
          hProperties: {
            href: '/glossary/#' + entry.id,
            className: ['codex-glossary-term'],
            'data-smart-tooltip': entry.definition,
            'data-glossary-term': entry.term,
            ...(entry.syllabification && { 'data-glossary-syllabification': entry.syllabification }),
            ...(entry.pronunciation && { 'data-glossary-pronunciation': entry.pronunciation }),
            ...(entry.phoneticPronunciation && { 'data-glossary-phonetic-pronunciation': entry.phoneticPronunciation }),
            ...(entry.partOfSpeech && { 'data-glossary-part-of-speech': entry.partOfSpeech }),
          },
        },
      };
    },
  };
}
