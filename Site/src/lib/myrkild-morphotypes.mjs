import { readFileSync } from 'node:fs';
import matter from 'gray-matter';

const source = matter(readFileSync(new URL('../../../Vault/System/Myrkild Morphotypes.md', import.meta.url), 'utf8')).data;
export const myrkildMorphotypes = Object.freeze(source.morphotypes);

export function knownMorphotype(value) {
  return typeof value === 'string' && Object.hasOwn(myrkildMorphotypes, value);
}
