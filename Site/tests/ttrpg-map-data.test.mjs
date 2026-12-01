import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { compileMapData, loadPluginMarkerSources } from '../scripts/generate-map-data.mjs';

function record(relativePath, data) {
  return { relativePath, data };
}

test('TTRPG Maps sidecars own geometry while linked notes own public meaning', () => {
  const records = [
    record('maps/world.md', {
      type: 'map',
      mapId: 'world',
      title: 'World Map',
      description: 'The world.',
      image: '/assets/maps/world.webp',
      width: 2000,
      height: 1000,
      mapMarkers: 'Assets/Maps/world.webp.markers.json',
    }),
    record('lore/fort.md', {
      sourcePath: 'Lore/Fort.md',
      type: 'location',
      title: 'Black Fort',
      description: 'A fortified crossing.',
      era: 'CITADEL',
      faction: 'Krass Dominion',
      map: {
        id: 'world',
        x: 72.5,
        y: 35.25,
        marker: 'fortification',
        layer: ['military/forts'],
        minZoom: 2,
      },
    }),
  ];
  const warnings = [];
  const maps = compileMapData(records, {
    warnings,
    pluginSources: {
      world: {
        layers: [{ id: 'forts', name: 'civilisation/fortifications', visible: true }],
        markers: [{
          id: 'fort-marker',
          x: 0.255,
          y: 0.75,
          layer: 'forts',
          link: 'Lore/Fort.md',
          minZoom: 0.5,
        }],
      },
    },
  });

  assert.deepEqual(warnings, []);
  assert.equal(maps.world.markers.length, 1);
  const fort = maps.world.markers[0];
  assert.equal(fort.x, 25.5);
  assert.equal(fort.y, 75);
  assert.equal(fort.marker, 'fortification');
  assert.equal(fort.minZoom, 2, 'public zoom remains note-owned');
  assert.deepEqual(fort.layers, ['civilisation/fortifications', 'military/forts']);
  assert.equal(fort.page, '/lore/fort/');
});

test('TTRPG Maps marker sources load only from safe vault-relative paths', async () => {
  const vaultRoot = mkdtempSync(path.join(tmpdir(), 'viscerium-map-'));
  const markerDir = path.join(vaultRoot, 'Assets', 'Maps');
  mkdirSync(markerDir, { recursive: true });
  const sidecar = path.join(markerDir, 'world.webp.markers.json');
  writeFileSync(sidecar, JSON.stringify({ layers: [], markers: [] }));

  const records = [record('maps/world.md', {
    type: 'map',
    mapId: 'world',
    mapMarkers: 'Assets/Maps/world.webp.markers.json',
  })];
  const loaded = await loadPluginMarkerSources(records, { vaultRoot });
  assert.deepEqual(loaded.warnings, []);
  assert.deepEqual(loaded.pluginSources.world, { layers: [], markers: [] });

  const unsafe = await loadPluginMarkerSources([
    record('maps/unsafe.md', {
      type: 'map',
      mapId: 'unsafe',
      mapMarkers: '../outside.json',
    }),
  ], { vaultRoot });
  assert.equal(unsafe.pluginSources.unsafe, undefined);
  assert.match(unsafe.warnings[0], /unsafe/);
});

test('linked polygon regions preserve geometry, layer visibility and preview settings', () => {
  const records = [
    record('maps/world.md', { type: 'map', mapId: 'world', title: 'World' }),
    record('nations/okse.md', {
      sourcePath: 'Lore/Nations/Okse Dominion.md', title: 'Okse Dominion',
      type: 'nation', description: 'A northern dominion.',
    }),
  ];
  const polygon = [{ x: 0.2, y: 0.3 }, { x: 0.4, y: 0.3 }, { x: 0.4, y: 0.6 }];
  const drawing = {
    id: 'border', kind: 'polygon', layerId: 'borders', visible: true, polygon,
    style: { regionLink: 'Okse Dominion', regionInvisible: true, regionHoverPreview: true,
      strokeColor: '#ff0000', strokeWidth: 2, fillColor: '#ff0000', fillOpacity: 0.15 },
  };
  const warnings = [];
  const maps = compileMapData(records, { warnings, pluginSources: { world: {
    drawLayers: [{ id: 'borders', name: 'Borders', visible: false }],
    drawings: [
      drawing,
      { ...drawing, id: 'hidden', visible: false },
      { ...drawing, id: 'unlinked', style: {} },
      { ...drawing, id: 'missing', style: { regionLink: 'Unpublished' } },
      { ...drawing, id: 'bad', polygon: [{ x: -1, y: 0 }, ...polygon] },
    ],
  } } });
  assert.equal(maps.world.regions.length, 1);
  const [region] = maps.world.regions;
  assert.equal(region.title, 'Okse Dominion');
  assert.equal(region.description, 'A northern dominion.');
  assert.equal(region.page, '/nations/okse/');
  assert.deepEqual(region.points, [{ x: 20, y: 30 }, { x: 40, y: 30 }, { x: 40, y: 60 }]);
  assert.equal(region.layer, 'Borders');
  assert.equal(region.layerVisible, false);
  assert.equal(region.invisible, true);
  assert.equal(region.hoverPreview, true);
  assert.equal(region.strokeColor, '#ff0000');
  assert.equal(region.fillOpacity, 0.15);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /published note/);
  assert.match(warnings[1], /invalid polygon/);
});

test('Atlas symbols derive from lore and semantic layers, not authoring icon colour', () => {
  const records = [
    record('maps/world.md', { type: 'map', mapId: 'world', title: 'World', era: 'CITADEL' }),
    record('places/capital.md', { type: 'location', title: 'Capital City', location_kind: 'settlement',
      sidebar: { meta: [{ label: 'Type', value: 'Capital' }] } }),
    record('places/port.md', { type: 'location', title: 'Harbour', location_kind: 'settlement' }),
    record('places/fort.md', { type: 'location', title: 'Fort', map: { id: 'world', marker: 'military', minZoom: 1 } }),
  ];
  const { world } = compileMapData(records, { pluginSources: { world: {
    layers: [{ id: 'settlements', name: 'civilisation/settlements' }, { id: 'ports', name: 'civilisation/ports', visible: false }],
    markers: [
      { link: 'Capital City', x: .5, y: .5, layer: 'settlements', iconKey: 'pinRed' },
      { link: 'Harbour', x: .6, y: .4, layer: 'ports', iconKey: 'pinRed' },
      { link: 'Fort', x: .7, y: .3, layer: 'settlements', iconKey: 'pinRed' },
    ],
  } } });
  assert.equal(world.era, 'CITADEL');
  const byTitle = Object.fromEntries(world.markers.map((marker) => [marker.title, marker]));
  assert.equal(byTitle['Capital City'].marker, 'capital');
  assert.equal(byTitle.Harbour.marker, 'port');
  assert.equal(byTitle.Harbour.layerVisible, false);
  assert.equal(byTitle.Fort.marker, 'military');
  assert.equal(byTitle.Fort.minZoom, 1);
});

test('Atlas infers distinct medieval landmark classes', () => {
  const kinds = ['hamlet', 'village', 'town', 'city', 'bridge', 'tower', 'keep', 'castle', 'shrine', 'mill', 'mine'];
  const records = [record('maps/world.md', {type: 'map', mapId: 'world', title: 'World', era: 'CITADEL'}),
    ...kinds.map(kind => record('places/'+kind+'.md', {type:'location',title:kind,settlement_scale:kind}))];
  const {world} = compileMapData(records, {pluginSources:{world:{markers:kinds.map(kind=>({link:kind,x:.5,y:.5}))}}});
  assert.deepEqual(world.markers.map(marker=>marker.marker).sort(), [...kinds].sort());
});
