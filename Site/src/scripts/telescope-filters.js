import { telescopeFacetOptions } from '../lib/telescope-scope.mjs';

const eraOptions = [['context', 'Current context'], ['all', 'All eras'],
  ...['CITADEL', 'SMOG', 'NEARSIGHT', 'ENTROPY'].map((era) => [era, era])];

export function createTelescopeFilters(dialog, onChange) {
  const existing = dialog.querySelector('[data-telescope-filters]');
  if (existing) return existing;
  const group = document.createElement('div');
  group.dataset.telescopeFilters = '';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Search filters');
  group.style.cssText = 'display:flex;flex-wrap:wrap;gap:.45rem .75rem;padding:.5rem 1rem;align-items:end;';
  for (const [name, label] of [['era', 'Era'], ['category', 'Category'], ['type', 'Article type']]) {
    const wrapper = document.createElement('label');
    wrapper.style.cssText = 'display:grid;gap:.2rem;flex:1 1 8rem;min-width:0;font-size:.8rem;color:var(--sl-color-white);';
    wrapper.append(label);
    const select = document.createElement('select');
    select.dataset.facet = name;
    select.style.cssText = 'width:100%;min-width:0;min-height:2.5rem;font:inherit;color:var(--sl-color-white);background:var(--sl-color-bg);border:1px solid var(--sl-color-gray-4);border-radius:.25rem;padding:.3rem;';
    wrapper.append(select);
    group.append(wrapper);
    select.addEventListener('change', () => onChange(name, select.value));
    if (name === 'era') setOptions(select, eraOptions, 'context');
  }
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset filters';
  reset.style.cssText = 'min-height:2.5rem;background:transparent;border:0;color:var(--sl-color-accent-high);font:inherit;text-decoration:underline;cursor:pointer;';
  reset.addEventListener('click', () => onChange('reset', ''));
  group.append(reset);
  dialog.querySelector('.telescope__search-header')?.insertAdjacentElement('afterend', group);
  // Keep filters out of the Recent tab, which has its own search behaviour.
  if (!document.getElementById('codex-telescope-filter-style')) {
    const style = document.createElement('style');
    style.id = 'codex-telescope-filter-style';
    style.textContent = '#telescope-dialog:has(#tab-recent[aria-selected="true"]) [data-telescope-filters]{display:none!important}';
    document.head.append(style);
  }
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
