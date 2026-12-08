import source from '../data/glossary.json' with { type: 'json' };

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
      || [entry.pronunciation, entry.partOfSpeech, entry.syllabification].some((value) => value !== undefined && !nonempty(value))
      || (href !== undefined && (typeof href !== 'string' || !/^\/(?:[a-z0-9][a-z0-9-]*\/)+$/.test(href)))) {
      throw new Error('Invalid glossary variable: ' + id);
    }
    byId.set(id, entry);
  }
  return byId;
}

export const glossaryVariables = validateGlossary(source);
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
            ...(entry.partOfSpeech && { 'data-glossary-part-of-speech': entry.partOfSpeech }),
          },
        },
      };
    },
  };
}
