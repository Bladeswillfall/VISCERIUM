import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalMarker } from '../src/lib/maps/atlas-historical-markers.mjs';

test('CITADEL landmarks have distinct unframed ink symbols', () => {
  const kinds = ['hamlet', 'village', 'town', 'city', 'capital', 'fortification', 'castle', 'tower', 'keep', 'bridge', 'shrine', 'mill'];
  const symbols = kinds.map((kind) => historicalMarker(kind, 'citadel'));
  assert.equal(new Set(symbols).size, kinds.length);
  for (const symbol of symbols) assert.match(symbol, /class="atlas-ink-symbol"/);
});
test('SMOG pins have distinct physical heads and one fixed needle anchor', () => {
  const kinds = ['capital', 'city', 'town', 'village', 'fortification', 'tower', 'bridge', 'military', 'port', 'ruin', 'anomaly', 'rift', 'map'];
  const symbols = kinds.map((kind) => historicalMarker(kind, 'smog'));
  assert.equal(new Set(symbols).size, kinds.length);
  for (const symbol of symbols) {
    assert.match(symbol, /viewBox="0 0 32 48"/);
    assert.match(symbol, /M15 8h2l-.6 31-1.2 1Z/);
  }
});
test('historical marker rendering uses fixed safe markup and leaves other eras unchanged', () => {
  assert.equal(historicalMarker('bridge', 'nearsight'), null);
  assert.equal(historicalMarker('capital', 'entropy'), null);
  assert.equal(historicalMarker('<script>', 'smog'), historicalMarker('location', 'smog'));
  assert.equal(historicalMarker('constructor', 'citadel'), historicalMarker('location', 'citadel'));
  assert.equal(historicalMarker('watchtower', 'citadel'), historicalMarker('tower', 'citadel'));
});
