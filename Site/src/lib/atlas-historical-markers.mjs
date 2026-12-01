// Original provisional vector illustrations for the Atlas. No third-party
// bitmap is embedded here. Shapes are fixed, not derived from untrusted text.
// The SMOG pin point is at (16,40); CSS aligns it to the authored coordinate.
const medieval = {
  hamlet: '<path d="M4 22V14l6-6 6 6v8M17 22v-6l5-5 5 5v6M3 22h25M9 22v-5h3v5"/>',
  village: '<path d="M3 24V15l5-5 5 5v9M12 24V12l5-6 5 6v12M22 24v-7l4-4 4 4v7M2 24h29M16 24v-5h3v5M6 18h3"/>',
  town: '<path d="M3 25V16l5-5 5 5v9M11 25V10l5-6 5 6v15M20 25V14l5-5 5 5v11M2 25h29M15 25v-7h3v7M6 19h3M24 18h3M16 11h2"/>',
  city: '<path d="M3 25V12h5V7h4v5h3V4h4v8h3V8h4v4h3v13H3ZM3 16h26M7 12v4m5-4v4m8-4v4m5-4v4M13 25v-5q3-5 6 0v5M7 20h3m12 0h3"/>',
  capital: '<path d="M2 26V11h3V7h4v4h3V5h3V2h3v3h3v6h3V7h4v4h2v15H2ZM2 16h28M6 16v5m4-5v5m12-5v5m4-5v5M13 26v-6q3-5 6 0v6M16 6v5M2 28h28"/>',
  fortification: '<path d="M3 26V8h4v4h4V8h4v4h4V8h4v4h5V8h2v18H3ZM3 16h27M6 20h4m12 0h4M13 26v-6q3-4 6 0v6M3 28h27"/>',
  castle: '<path d="M3 27V9h3V5h3v4h3V3h3v4h3V3h3v6h3V5h3v4h3v18H3ZM3 13h27M10 13v14M22 13v14M13 27v-6q3-5 6 0v6M6 17h2m16 0h2"/>',
  tower: '<path d="M9 28 11 11H8V6h4v3h3V6h4v3h3V6h3v5h-3l2 17H9ZM11 14h11M15 18v4h3v-4ZM9 28h15M13 25h2m5-9h2"/>',
  keep: '<path d="M6 27V8h4V4h4v4h4V4h4v4h4v19H6ZM6 13h20M10 17h3v4h-3zM19 17h3v4h-3zM14 27v-5q2-3 4 0v5M6 29h20"/>',
  bridge: '<path d="M2 13h28v5h-3v7h-4v-4q-3-9-7 0v4h-3v-4q-3-9-7 0v4H2v-7M2 16h28M3 10h26M3 28q4-3 8 0t8 0 8 0"/>',
  port: '<path d="M16 4v22M12 8h8M16 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 17v4q4 7 11 6 7 1 11-6v-4M2 20l3-3 3 3m16 0 3-3 3 3"/>',
  military: '<path d="M8 28V3M8 5h17l-6 5 6 5H8M4 28h8M9 7l9 5"/>',
  battlefield: '<path d="m6 4 20 21m-2 3 5-5M3 8l5-5M26 4 6 25m2 3-5-5M24 3l5 5"/>',
  ruin: '<path d="M5 27V7l5 3 3-7 4 9 5-3 5 5v13H5M4 27h24M14 27v-7q3-4 6 0v7M9 14l3 4-3 4m14-3 3 3"/>',
  shrine: '<path d="M3 27V15l13-10 13 10v12H3ZM16 5V1M12 3h8M12 27v-7q4-6 8 0v7M6 17h3m14 0h3"/>',
  mill: '<path d="M10 27 12 13h8l2 14H10ZM16 13V3m0 10 10-4m-10 4 4 10m-4-10L6 17M14 27v-6h4v6"/>',
  mine: '<path d="M3 27 12 5l6 8 4-6 7 20H3ZM11 27v-5q5-9 10 0v5M9 13l3-3m8 4 2-3"/>',
  natural: '<path d="M2 27 12 8l5 9 4-7 9 17H2ZM8 15l4-7 4 7M18 16l3-6 4 8"/>',
  infrastructure: '<path d="M3 27V15l7-5 7 5v12M17 27V8h8v19M2 27h28M7 19h4m10-7h2m-2 5h2"/>',
  rift: '<path d="M17 2 9 11l7 4-8 15 16-16-8-5 1-7ZM4 10l3 4m20 7-3-2"/>',
  anomaly: '<path d="M16 3 19 12 29 16 19 20 16 29 12 20 3 16 12 12Z M16 10v12m-6-6h12"/>',
  map: '<path d="M5 5h22v22H5ZM8 8l6 3 5-2 5 3v11l-5-2-5 2-6-3ZM14 11v12m5-14v12"/>',
  location: '<path d="M16 8 24 16 16 24 8 16Z M16 13v6m-3-3h6"/>',
};
const aliases = { settlement: 'village', fort: 'fortification', fortress: 'fortification', watchtower: 'tower', crossing: 'bridge', abbey: 'shrine', chapel: 'shrine', temple: 'shrine', windmill: 'mill', watermill: 'mill', myrkild: 'rift', naranor: 'anomaly', wilderness: 'natural', region: 'location', site: 'location', route: 'location' };
const pinTypes = {
  capital: ['flag', '#98463b'], city: ['ring', '#98463b'], town: ['round', '#a9743e'],
  village: ['round', '#456c60'], hamlet: ['round-small', '#637a6d'],
  fortification: ['square', '#48535b'], castle: ['square', '#48535b'],
  keep: ['square', '#65686a'], tower: ['triangle', '#777b78'],
  military: ['flag', '#3f5d49'], battlefield: ['cross', '#a34d3f'],
  bridge: ['triangle', '#bdab79'], port: ['ring', '#496e87'],
  ruin: ['cross', '#706963'], shrine: ['ring', '#b69e79'],
  mill: ['square', '#ad8b52'], mine: ['triangle', '#514b43'],
  infrastructure: ['square', '#8f8261'], natural: ['round-small', '#526448'],
  rift: ['striped', '#b78d36'], anomaly: ['beads', '#a48e50'],
  map: ['tag', '#b7a47e'], location: ['round', '#706a5a'],
};
function pinHead(shape, color) {
  const edge = '#292a25';
  const line = 'stroke="' + edge + '" stroke-width="1.1" stroke-linejoin="round"';
  const sphere = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${line}/><ellipse cx="${x-r*.25}" cy="${y-r*.35}" rx="${r*.46}" ry="${r*.24}" fill="#fff8df" opacity=".46"/><path d="M${x-r*.72} ${y+r*.4}Q${x} ${y+r*.95} ${x+r*.7} ${y+r*.24}" fill="none" stroke="#201d16" stroke-opacity=".35" stroke-width="1"/>`;
  switch (shape) {
    case 'flag': return `<path d="M16 8 30 10 25 15 30 20 16 18Z" fill="${color}" ${line}/><path d="M18 10l9 1m-9 5 9 2" stroke="#f6e2b4" stroke-opacity=".4" fill="none"/>`+sphere(16,6,3.1,'#b0a48a');
    case 'square': return `<path d="M9 6 23 7 25 18 23 21 9 20 7 17Z" fill="#242822" ${line}/><path d="M7 5 23 6 23 17 7 16Z" fill="${color}" ${line}/><path d="m9 7 12 1" stroke="#f8e9c6" stroke-opacity=".55" stroke-width="1.4"/><path d="m12 9 6 0m-3-2v5" stroke="#ddd6b7" stroke-width="1.2"/>`;
    case 'triangle': return `<path d="M16 5 27 19 8 21 5 18Z" fill="#36352d" ${line}/><path d="M15 3 25 17 5 19Z" fill="${color}" ${line}/><path d="m15 6 6 9" stroke="#fff2d2" stroke-opacity=".55" stroke-width="1.3"/>`;
    case 'ring': return sphere(16,12,8,color)+'<circle cx="16" cy="12" r="3.4" fill="none" stroke="#f1dfb7" stroke-width="2"/>';
    case 'cross': return sphere(16,12,8,color)+'<path d="M11 7l10 10m0-10L11 17" stroke="#e9d8b5" stroke-width="1.8"/>';
    case 'striped': return sphere(16,12,8,color)+'<path d="M10 8l10 0M8.5 12h15M11 16h10" stroke="#38342a" stroke-width="2"/>';
    case 'beads': return sphere(16,24,4.5,'#ddd0aa')+sphere(16,17,4.5,color)+sphere(16,9,4.8,'#514e44');
    case 'tag': return `<path d="m16 10 12 3-2 17-13-3Z" fill="#d7c59a" ${line}/><path d="m17 17 7 2m-8 2 7 2" stroke="#756748" stroke-width="1.2"/>`+sphere(16,7,4.5,color);
    case 'round-small': return sphere(16,14,5.5,color);
    default: return sphere(16,12,7.5,color);
  }
}
export function historicalMarker(kind, era) {
  const key = Object.hasOwn(aliases, kind) ? aliases[kind] : kind;
  if (era === 'citadel') {
    const paths = Object.hasOwn(medieval, key) ? medieval[key] : medieval.location;
    return `<svg class="atlas-ink-symbol" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#463626" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  }
  if (era === 'smog') {
    const [shape, color] = Object.hasOwn(pinTypes,key) ? pinTypes[key] : pinTypes.location;
    return `<svg class="atlas-physical-pin" viewBox="0 0 32 48" aria-hidden="true"><ellipse cx="19" cy="40.4" rx="8.2" ry="2.3" fill="#211c15" opacity=".25"/><path d="M15 8h2l-.6 31-1.2 1Z" fill="#b0a58c" stroke="#39352e" stroke-width=".9"/><path d="M15.5 13v24" stroke="#eee8cf" stroke-width=".75"/>${pinHead(shape,color)}</svg>`;
  }
  return null;
}
