import { readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const keys = ['scale', 'formation', 'threat', 'protection', 'mobility'];
const nonempty = (value) => typeof value === 'string' && Boolean(value.trim());
const glossaryEntry = (id, entry) => ({ id, term: entry.term, definition: entry.definition, type: 'definition', category: 'Unit reference', era: 'Universal' });

function validateLevel(key, level) {
  if (!level || !nonempty(level.label)) throw new Error('Invalid UNIT level in ' + key);
  if (key === 'threat') {
    if (!Number.isInteger(level.value) || level.value < 0 || level.numeral !== String(level.value) || !/^#[0-9a-f]{6}$/i.test(level.color)) throw new Error('Invalid threat level: ' + level.value);
  } else {
    if (!nonempty(level.value) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(level.value)) throw new Error('Invalid UNIT level key: ' + level.value);
    if (['unknown', 'not-applicable'].includes(level.value)) throw new Error('Reserved UNIT level: ' + level.value);
    if (['protection', 'mobility'].includes(key) && !nonempty(level.numeral)) throw new Error('Missing numeral: ' + key + '/' + level.value);
  }
}

function compileScale(key, scale) {
  if (!scale || !nonempty(scale.label) || !Array.isArray(scale.groups) || !scale.groups.length) throw new Error('Missing UNIT scale: ' + key);
  const glossaryId = 'unit-' + key;
  const entries = [glossaryEntry(glossaryId, scale)];
  const levels = [];
  for (const group of scale.groups) {
    if (!group || !nonempty(group.id) || !Array.isArray(group.levels) || !group.levels.length) throw new Error('Invalid UNIT group: ' + key);
    if (key === 'threat' && group.levels.length !== 1) throw new Error('Each threat rating needs its own glossary group: ' + group.id);
    for (const level of group.levels) {
      validateLevel(key, level);
      levels.push({ ...level, glossaryId: group.id });
    }
    const entry = key === 'threat'
      ? { ...group, term: `${scale.label} ${group.levels[0].numeral}: ${group.levels[0].label}` }
      : group;
    entries.push(glossaryEntry(group.id, entry));
  }
  if (new Set(levels.map(level => level.value)).size !== levels.length) throw new Error('Duplicate UNIT level: ' + key);
  return { key, label: scale.label, glossaryId, levels, entries };
}

export function compileUnitScales(data) {
  const scales = Object.fromEntries(keys.map(key => [key, compileScale(key, data?.[key])]));
  const entries = Object.values(scales).flatMap(scale => scale.entries);
  if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error('Duplicate UNIT glossary ID');
  return { scales, entries };
}

export function selectUnitLevel(scale, raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const value = String(raw).trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!value) return null;
  return scale.levels.find(level => String(level.value) === value) ?? null;
}

const source = matter(readFileSync(path.resolve('../Vault/System/Unit Scales.md'), 'utf8')).data.scales;
const compiled = compileUnitScales(source);
export const unitScales = compiled.scales;
export const unitScaleGlossaryEntries = compiled.entries;

// Shared, theme-independent stroke paths; no font or private-use characters.
export const pentadicGlyphs = Object.freeze(source.pentadic ?? {});
