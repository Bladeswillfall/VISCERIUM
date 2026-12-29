// The public card reads the same flat profile properties as Obsidian Bases.
// Only the already-published docs collection may supply a linked profile.
const THREAT_COLORS = ['#6f747c', '#727b62', '#9d8b48', '#c99b3f', '#db7928', '#d84a32', '#c8322d', '#ad2029', '#861823', '#63131d', '#3f0b15'];
const NUMERALS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const PROTECTION = ['none', 'light', 'standard', 'heavy', 'fortified'];
const MOBILITY = ['static', 'limited', 'standard', 'high', 'extreme'];
const PHYSICAL_SCALE = ['tiny', 'small', 'human', 'large', 'huge', 'colossal'];
const FORMATION_SCALE = ['element', 'formation', 'major-formation', 'operational-force', 'strategic-force'];
const THREAT_BANDS = ['0', '1', '2', '3-4', '3-4', '5-6', '5-6', '7-8', '7-8', '9', '10'];

const clean = (value) => typeof value === 'string' ? value.trim() : '';
const values = (value) => (Array.isArray(value) ? value : clean(value).split(',')).map(clean).filter(Boolean);
const slug = (value) => clean(value).toLowerCase().replace(/[\s_]+/g, '-');
const humanize = (value) => clean(value).replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function isPublishedProfile(data) {
  return data?.status === 'published' && (data.type === 'myrkild-unit'
    || (Boolean(clean(data.unit_id)) && ['entity', 'unit'].includes(slug(data.profile_scope))));
}

function threatValue(value) {
  if (typeof value !== 'number' && !clean(value)) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= 10 ? number : null;
}

function stat(label, raw, levels) {
  const level = levels.indexOf(slug(raw));
  return { label, numeral: level < 0 ? '?' : NUMERALS[level], detail: level < 0 ? '' : humanize(raw) };
}

function known(value) {
  return !['', 'unknown', 'not-applicable'].includes(slug(value));
}

function profileDetails(data, scope) {
  if (scope === 'unit') {
    return [
      { label: 'Composition', value: clean(data.composition) },
      { label: 'Formation', value: known(data.formation_scale) ? humanize(data.formation_scale) : '' },
    ].filter((detail) => detail.value);
  }
  return scope === 'entity' && known(data.physical_scale)
    ? [{ label: 'Scale', value: humanize(data.physical_scale) }] : [];
}

function cardModel(data) {
  const scope = slug(data.profile_scope) || 'profile';
  const threat = threatValue(data.threat_rating);
  const unitClass = slug(data.unit_class) || (data.type === 'myrkild-unit' ? 'myrkild' : 'profile');
  const era = Array.isArray(data.era) ? values(data.era).join(' / ') : clean(data.era);
  return {
    title: clean(data.title) || clean(data.unit_name),
    scope,
    era: era || 'Unassigned',
    context: values(data.faction).join(' · ') || clean(data.myrkild_species) || values(data.species).join(' · ') || clean(data.origin),
    unitClass,
    identity: [unitClass, slug(data.engagement), slug(data.primary_role || data.role)].filter(Boolean).map(humanize),
    details: profileDetails(data, scope),
    meta: [data.origin, data.strain, data.subtype].map(clean).filter(Boolean),
    traits: values(data.traits).slice(0, 5).map(humanize),
    threat,
    threatColor: THREAT_COLORS[threat ?? 0],
    stats: [
      { label: 'Threat', numeral: threat === null ? '?' : NUMERALS[threat], detail: '' },
      stat('Protection', data.protection, PROTECTION),
      stat('Mobility', data.mobility, MOBILITY),
    ],
  };
}

export function selectSidebarUnitProfile(article, docs = []) {
  if (article?.status !== 'published') return null;
  const reference = clean(article.sidebar?.unitProfile);
  if (!reference) return isPublishedProfile(article) ? cardModel(article) : null;

  const matches = docs.map((entry) => entry.data).filter((data) =>
    isPublishedProfile(data) && clean(data.unit_id) === reference);
  return matches.length === 1 ? cardModel(matches[0]) : null;
}

export function unitTermId(value) {
  return 'unit-' + slug(value);
}

function referenceScale(key, label, labels, ids, selectedIndex) {
  const levels = labels.map((value, index) => ({
    label: value,
    glossaryId: 'unit-' + key + '-' + ids[index],
    ...(['protection', 'mobility'].includes(key) && { numeral: NUMERALS[index] }),
  }));
  return {
    key, label, levels, selectedIndex,
    glossaryId: 'unit-' + key,
    current: levels[selectedIndex] ?? null,
  };
}

// Both views share the ordinal scales; the glossary owns their definitions.
export function unitReferenceScales(profile) {
  if (!profile) return [];
  const rows = [];
  if (profile.scope === 'entity') {
    const size = profile.details.find((detail) => detail.label === 'Scale')?.value;
    rows.push(referenceScale('scale', 'Physical scale', PHYSICAL_SCALE.map(humanize), PHYSICAL_SCALE, PHYSICAL_SCALE.indexOf(slug(size))));
  } else if (profile.scope === 'unit') {
    const size = profile.details.find((detail) => detail.label === 'Formation')?.value;
    rows.push(referenceScale('formation', 'Formation scale', FORMATION_SCALE.map(humanize), FORMATION_SCALE, FORMATION_SCALE.indexOf(slug(size))));
  }
  rows.push(referenceScale('threat', 'Threat', NUMERALS, THREAT_BANDS, profile.threat ?? -1));
  for (const [key, label, values] of [['protection', 'Protection', PROTECTION], ['mobility', 'Mobility', MOBILITY]]) {
    const value = profile.stats.find((stat) => stat.label === label)?.detail;
    rows.push(referenceScale(key, label, values.map(humanize), values, values.indexOf(slug(value))));
  }
  return rows;
}
