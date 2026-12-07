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
export function remarkGlossaryVariables() {
  return (tree, file) => {
    function visit(node) {
      if (node.type === 'link' && node.url.startsWith('var:')) {
        const id = node.url.slice(4);
        const entry = glossaryVariables.get(id);
        if (!entry) throw new Error('Unknown glossary variable "' + id + '" in ' + (file.path ?? 'Markdown'));
        if (entry.type === 'text') {
          node.type = 'text';
          node.value = entry.term;
          delete node.children;
          delete node.url;
          delete node.title;
          return;
        }
        node.url = '/glossary/#' + entry.id;
        if (!node.children?.length) node.children = [{ type: 'text', value: entry.term }];
        node.data ??= {};
        node.data.hProperties = {
          ...node.data.hProperties,
          className: ['codex-glossary-term'],
          'data-smart-tooltip': entry.term + ': ' + entry.definition,
        };
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(tree);
  };
}
