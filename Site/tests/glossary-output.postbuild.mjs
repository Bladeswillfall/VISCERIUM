import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { glossaryEntries } from '../src/lib/glossary.mjs';

const dist = new URL('../dist/', import.meta.url);

test('every published glossary term has a unique anchor in the built glossary', async () => {
  const html = await fs.readFile(new URL('glossary/index.html', dist), 'utf8');
  for (const { id, href } of glossaryEntries) {
    const anchors = html.match(new RegExp(`<[^>]+\\sid=["']${id}["'](?=\\s|>)`, 'g')) ?? [];
    assert.equal(anchors.length, 1, `Expected one glossary anchor for ${id}`);
    if (href) await fs.access(new URL(href.slice(1) + 'index.html', dist));
  }
});
