import { telescopeFacetOptions } from '../../lib/search/telescope-scope.mjs';

const eraOptions = [['context', 'Current context'], ['all', 'All eras'],
  ...['CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY'].map((era) => [era, era + ' + Universal']),
  ['Universal', 'Universal only']];

export function createTelescopeFilters(dialog, onChange) {
  const existing = dialog.querySelector('[data-telescope-filters]');
  if (existing) return existing;
  const group = document.createElement('div');
  group.dataset.telescopeFilters = '';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Search filters');
  group.className = 'codex-search-filters';
  for (const [name, label] of [['era', 'Era'], ['category', 'Category'], ['type', 'Article type']]) {
    const wrapper = document.createElement('div');
    wrapper.className = 'codex-search-facet';
    const caption = document.createElement('label');
    const select = document.createElement('select');
    select.id = `codex-search-facet-${name}`;
    select.dataset.facet = name;
    // Keep option text outside the label so its exact name stays stable.
    caption.htmlFor = select.id;
    caption.textContent = label;
    wrapper.append(caption, select);
    group.append(wrapper);
    select.addEventListener('change', () => onChange(name, select.value));
    if (name === 'era') setOptions(select, eraOptions, 'context');
  }
  const summary = document.createElement('div');
  summary.className = 'codex-search-filter-summary';
  const scope = document.createElement('p');
  scope.className = 'telescope__scope';
  scope.dataset.telescopeScopeLabel = '';
  summary.append(scope);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset filters';
  reset.className = 'codex-search-reset';
  reset.addEventListener('click', () => onChange('reset', ''));
  summary.append(reset);
  group.append(summary);
  dialog.querySelector('.telescope__search-header')?.insertAdjacentElement('afterend', group);
  return group;
}

function setOptions(select, options, selected) {
  const fragment = document.createDocumentFragment();
  for (const [value, label] of options) fragment.append(new Option(label, value));
  select.replaceChildren(fragment);
  select.value = options.some(([value]) => value === selected) ? selected : options[0][0];
}

export function syncTelescopeFilters(group, pages, metadata, facets) {
  group.querySelector('[data-facet="era"]').value = facets.era;
  for (const [field, allLabel] of [['category', 'All categories'], ['type', 'All types']]) {
    const options = telescopeFacetOptions(pages, metadata, field);
    if (!options.includes(facets[field])) facets[field] = '';
    setOptions(group.querySelector('[data-facet="' + field + '"]'),
      [['', allLabel], ...options.map((value) => [value, value.replace(/[-_]/g, ' ').replace(/^./, (letter) => letter.toUpperCase())])], facets[field]);
  }
}
