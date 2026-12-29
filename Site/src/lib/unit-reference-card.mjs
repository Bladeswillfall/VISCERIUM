// The public card reads the same flat profile properties as Obsidian Bases.
// Only the already-published docs collection may supply a linked profile.
import { unitScales, selectUnitLevel } from './unit-scales.mjs';

const clean = (value) => typeof value === 'string' ? value.trim() : '';
const values = (value) => (Array.isArray(value) ? value : clean(value).split(',')).map(clean).filter(Boolean);
const slug = (value) => clean(value).toLowerCase().replace(/[\s_]+/g, '-');
const humanize = (value) => clean(value).replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function isPublishedProfile(data) {
  return data?.status === 'published' && (data.type === 'myrkild-unit'
    || (Boolean(clean(data.unit_id)) && ['entity', 'unit'].includes(slug(data.profile_scope))));
}

function referenceScale(key, raw, scales) {
  const scale = scales[key];
  const current = selectUnitLevel(scale, raw);
  return { ...scale, current, selectedIndex: current ? scale.levels.indexOf(current) : -1 };
}

function referenceRows(data, scope, scales) {
  const rows = [];
  if (scope === 'entity') rows.push(referenceScale('scale', data.physical_scale, scales));
  if (scope === 'unit') rows.push(referenceScale('formation', data.formation_scale, scales));
  rows.push(referenceScale('threat', data.threat_rating, scales));
  rows.push(referenceScale('protection', data.protection, scales));
  rows.push(referenceScale('mobility', data.mobility, scales));
  return rows;
}

function profileDetails(data, scope, rows) {
  const size = rows.find(row => row.key === (scope === 'unit' ? 'formation' : 'scale'))?.current?.label;
  if (scope === 'unit') return [{ label: 'Composition', value: clean(data.composition) }, { label: 'Formation', value: size }].filter(detail => detail.value);
  return scope === 'entity' && size ? [{ label: 'Scale', value: size }] : [];
}

function stat(row) {
  return { key: row.key, label: row.label, numeral: row.current?.numeral ?? '?', detail: row.current?.label ?? '' };
}

function cardModel(data, scales) {
  const scope = slug(data.profile_scope) || 'profile';
  const rows = referenceRows(data, scope, scales);
  const threatLevel = rows.find(row => row.key === 'threat').current;
  const unitClass = slug(data.unit_class) || (data.type === 'myrkild-unit' ? 'myrkild' : 'profile');
  const era = Array.isArray(data.era) ? values(data.era).join(' / ') : clean(data.era);
  return {
    title: clean(data.title) || clean(data.unit_name),
    scope,
    era: era || 'Unassigned',
    context: values(data.faction).join(' · ') || clean(data.myrkild_species) || values(data.species).join(' · ') || clean(data.origin),
    unitClass,
    identity: [unitClass, slug(data.engagement), slug(data.primary_role || data.role)].filter(Boolean).map(humanize),
    details: profileDetails(data, scope, rows),
    meta: [data.origin, data.strain, data.subtype].map(clean).filter(Boolean),
    traits: values(data.traits).slice(0, 5).map(humanize),
    threat: threatLevel?.value ?? null,
    threatColor: threatLevel?.color ?? scales.threat.levels[0].color,
    scales: rows,
    stats: [
      { key: 'threat', label: scales.threat.label, numeral: threatLevel?.label ?? '?', detail: '' },
      ...rows.filter(row => ['protection', 'mobility'].includes(row.key)).map(stat),
    ],
  };
}

export function selectSidebarUnitProfile(article, docs = [], scales = unitScales) {
  if (article?.status !== 'published') return null;
  const reference = clean(article.sidebar?.unitProfile);
  if (!reference) return isPublishedProfile(article) ? cardModel(article, scales) : null;

  const matches = docs.map((entry) => entry.data).filter((data) =>
    isPublishedProfile(data) && clean(data.unit_id) === reference);
  return matches.length === 1 ? cardModel(matches[0], scales) : null;
}

export function unitTermId(value) {
  return 'unit-' + slug(value);
}

/** @typedef {{ value: string | number, label: string, glossaryId: string, numeral?: string, color?: string }} UnitScaleLevel */
/** @typedef {{ key: string, label: string, glossaryId: string, levels: UnitScaleLevel[], current: UnitScaleLevel | null, selectedIndex: number }} UnitReferenceRow */

// The card and Storyteller reference use the same resolved rows.
/** @returns {UnitReferenceRow[]} */
export function unitReferenceScales(profile) {
  return profile?.scales ?? [];
}
