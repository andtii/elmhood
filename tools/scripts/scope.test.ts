import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScope, sitePlace, tileBranch, tileOutside, vehicleOf, type Deletions } from './scope.ts';

test('main has no lane and no violations', () => {
  assert.deepEqual(checkScope('main', ['apps/client/src/main.ts', 'town/tiles/+0_+0/tile.gen.json']), { lane: 'main', violations: [] });
});

test('tile lane: own tile folder is allowed', () => {
  const r = checkScope('tile/+0_+0', [
    'town/tiles/+0_+0/tile.tsx',
    'town/tiles/+0_+0/buildings/w123/building.tsx',
    'town/tiles/+0_+0/buildings/w123/refs.md',
  ]);
  assert.equal(r.lane, 'tile:+0_+0');
  assert.deepEqual(r.violations, []);
});

test('tile lane: gen files, other tiles, claim files and core are violations', () => {
  const r = checkScope('tile/+0_+0', [
    'town/tiles/+0_+0/tile.gen.json',
    'town/tiles/+0_+0/buildings/w123/building.gen.json',
    'town/tiles/+1_+0/tile.tsx',
    'town/tiles/+0_+00/tile.tsx',
    'claims/+0_+0.md',
    'claims/+1_+0.md',
    'apps/client/src/main.ts',
    'town/tiles/+0_+0/ok.md',
  ]);
  assert.deepEqual(r.violations, [
    'apps/client/src/main.ts',
    'claims/+0_+0.md',
    'claims/+1_+0.md',
    'town/tiles/+0_+0/buildings/w123/building.gen.json',
    'town/tiles/+0_+0/tile.gen.json',
    'town/tiles/+0_+00/tile.tsx',
    'town/tiles/+1_+0/tile.tsx',
  ]);
});

test('tile lane: negative ids', () => {
  const r = checkScope('tile/-3_+2', ['town/tiles/-3_+2/tile.tsx', 'town/tiles/+3_+2/tile.tsx']);
  assert.equal(r.lane, 'tile:-3_+2');
  assert.deepEqual(r.violations, ['town/tiles/+3_+2/tile.tsx']);
});

test('core lane: anything outside town/tiles', () => {
  const r = checkScope('core/client', ['apps/client/src/main.ts', 'packages/town-kit/src/roof.ts', 'AGENTS.md', 'claims/core-client.md']);
  assert.equal(r.lane, 'core:client');
  assert.deepEqual(r.violations, []);
});

test('core lane: hand files in town/tiles are violations', () => {
  const r = checkScope('core/client', ['apps/client/src/main.ts', 'town/tiles/+0_+0/tile.tsx', 'town/tiles/+0_+0/buildings/w1/building.tsx']);
  assert.deepEqual(r.violations, ['town/tiles/+0_+0/buildings/w1/building.tsx', 'town/tiles/+0_+0/tile.tsx']);
});

test('core lane: gen files only together with a pipeline change', () => {
  const gen = ['town/tiles/+0_+0/tile.gen.json', 'town/roads.gen.json'];
  assert.deepEqual(checkScope('core/pipeline', gen).violations, gen.slice().sort());
  assert.deepEqual(checkScope('core/pipeline', [...gen, 'tools/pipeline/src/build-tile.ts']).violations, []);
});

test("a core lane with a new timetable or places brings the streets' data made from them, nothing else generated", () => {
  const streets = ['town/streets.gen.json', 'town/tiles/+0_+0/streets.gen.json'];
  assert.deepEqual(checkScope('core/buses', ['town/buses.json', ...streets]).violations, []);
  assert.deepEqual(checkScope('core/places-refresh', ['town/places.gen.json', ...streets]).violations, []);
  assert.deepEqual(checkScope('core/client', streets).violations, streets);
  assert.deepEqual(checkScope('core/buses', ['town/buses.json', 'town/tiles/+0_+0/tile.gen.json']).violations, ['town/tiles/+0_+0/tile.gen.json']);
});

test('core places lane: refreshes town/places.gen.json on its own, no other gen file', () => {
  assert.deepEqual(checkScope('core/places-refresh', ['town/places.gen.json']).violations, []);
  assert.deepEqual(checkScope('core/places', ['town/places.gen.json']).violations, []);
  assert.deepEqual(checkScope('core/places-refresh', ['town/roads.gen.json']).violations, ['town/roads.gen.json']);
  assert.deepEqual(checkScope('core/client', ['town/places.gen.json']).violations, ['town/places.gen.json']);
});

// Osby's box in town/region.json on 250 m tiles: x -11000..-6250, z 16500..21500
const OSBY = { key: 'osby', txMin: -44, txMax: -26, tyMin: -86, tyMax: -67 };
const DIO = { key: 'dio', txMin: 16, txMax: 24, tyMin: 35, tyMax: 44 };

test("core places lane: a town's places, and the streets' data of that town made again with them", () => {
  const own = ['town/areas/osby/places.gen.json', 'town/areas/osby/streets.gen.json', 'town/tiles/-37_-76/streets.gen.json'];
  assert.deepEqual(checkScope('core/places-stale', own, [OSBY, DIO]).violations, []);
  assert.deepEqual(checkScope('core/places-stale', [...own, 'town/areas/dio/places.gen.json', 'town/areas/dio/streets.gen.json'], [OSBY, DIO]).violations, []);
});

test("core places lane: no other town's streets, nothing else generated, and no other lane", () => {
  const places = 'town/areas/osby/places.gen.json';
  const not = [
    'town/areas/dio/streets.gen.json', 'town/areas/osby/roads.gen.json', 'town/streets.gen.json',
    'town/tiles/+0_+0/streets.gen.json', 'town/tiles/+20_+40/streets.gen.json', 'town/tiles/-37_-76/tile.gen.json',
  ];
  assert.deepEqual(checkScope('core/places-stale', [places, ...not], [OSBY, DIO]).violations, not);
  // the streets' data without the places, a town that isn't one, and the same files from another lane
  assert.deepEqual(checkScope('core/places-stale', ['town/areas/osby/streets.gen.json'], [OSBY, DIO]).violations, ['town/areas/osby/streets.gen.json']);
  assert.deepEqual(checkScope('core/places-stale', [places], [DIO]).violations, [places]);
  for (const b of ['core/client', 'core/placesx', 'tile/-37_-76']) {
    assert.deepEqual(checkScope(b, [places, 'town/areas/osby/streets.gen.json'], [OSBY, DIO]).violations, [places, 'town/areas/osby/streets.gen.json'], b);
  }
});

test('core town lane: its own generated files on their own', () => {
  const own = [
    'town/areas/osby/roads.gen.json', 'town/areas/osby/places.gen.json',
    'town/tiles/-37_-76/tile.gen.json', 'town/tiles/-37_-76/streets.gen.json',
    'town/tiles/-44_-86/tile.gen.json', 'town/tiles/-26_-67/tile.gen.json',
  ];
  assert.deepEqual(checkScope('core/osby', own, [OSBY, DIO]).violations, []);
  assert.equal(checkScope('core/osby', own, [OSBY, DIO]).lane, 'core:osby');
});

test('core town lane: nothing of Älmhult\'s or another town\'s, no hand files in tiles', () => {
  const r = checkScope('core/osby', [
    'town/tiles/+0_+0/tile.gen.json', 'town/roads.gen.json', 'town/places.gen.json', 'town/line.gen.json',
    'town/areas/dio/roads.gen.json', 'town/tiles/+20_+40/tile.gen.json',
    'town/tiles/-45_-76/tile.gen.json', 'town/tiles/-37_-66/tile.gen.json',
    'town/tiles/-37_-76/tile.tsx', 'town/areas/osby/x/roads.gen.json',
  ], [OSBY, DIO]);
  assert.deepEqual(r.violations, [
    'town/areas/dio/roads.gen.json', 'town/areas/osby/x/roads.gen.json', 'town/line.gen.json', 'town/places.gen.json',
    'town/roads.gen.json', 'town/tiles/+0_+0/tile.gen.json', 'town/tiles/+20_+40/tile.gen.json',
    'town/tiles/-37_-66/tile.gen.json', 'town/tiles/-37_-76/tile.tsx', 'town/tiles/-45_-76/tile.gen.json',
  ]);
});

test('core town lane: only a town\'s own key, and with a pipeline change as any core lane', () => {
  const gen = ['town/areas/osby/roads.gen.json', 'town/tiles/-37_-76/tile.gen.json'];
  assert.deepEqual(checkScope('core/osby-roads', gen, [OSBY]).violations, gen);
  assert.deepEqual(checkScope('core/osby', gen).violations, gen);
  assert.deepEqual(checkScope('core/osby', [...gen, 'town/roads.gen.json', 'tools/pipeline/src/build.ts'], [OSBY]).violations, []);
});

test('vehicle lane', () => {
  const r = checkScope('vehicle/volvo-240', ['assets/vehicles/volvo-240/model.glb', 'assets/vehicles/saab/model.glb', 'apps/client/x.ts']);
  assert.equal(r.lane, 'vehicle:volvo-240');
  assert.deepEqual(r.violations, ['apps/client/x.ts', 'assets/vehicles/saab/model.glb']);
});

test('vehicle/<name>-<word>: a second piece of work on a vehicle, in its folder only', () => {
  const folders = ['blaljus', 'volvo', 'volvo-240'];
  // the vehicle the branch is about: itself, the longest folder it starts with, or a new one
  assert.equal(vehicleOf('blaljus', folders), 'blaljus');
  assert.equal(vehicleOf('blaljus-steps', folders), 'blaljus');
  assert.equal(vehicleOf('volvo-240', folders), 'volvo-240');
  assert.equal(vehicleOf('volvo-240-wheels', folders), 'volvo-240');
  assert.equal(vehicleOf('volvo-wheels', folders), 'volvo');
  assert.equal(vehicleOf('saab', folders), 'saab');
  assert.equal(vehicleOf('blaljus-', folders), 'blaljus-');
  assert.equal(vehicleOf('blaljus--x', folders), 'blaljus--x');
  const r = checkScope('vehicle/blaljus-steps', ['assets/vehicles/blaljus/index.ts', 'assets/vehicles/blaljus-steps/x.ts', 'assets/vehicles/volvo/a.ts', 'town/tiles/-3_-5/tile.tsx'], [], folders);
  assert.equal(r.lane, 'vehicle:blaljus');
  assert.deepEqual(r.violations, ['assets/vehicles/blaljus-steps/x.ts', 'assets/vehicles/volvo/a.ts', 'town/tiles/-3_-5/tile.tsx']);
  // a vehicle of its own whose name has a dash stays itself, and a new one too
  assert.deepEqual(checkScope('vehicle/volvo-240', ['assets/vehicles/volvo-240/m.glb', 'assets/vehicles/volvo/m.glb'], [], folders).violations, ['assets/vehicles/volvo/m.glb']);
  assert.equal(checkScope('vehicle/tram', ['assets/vehicles/tram/m.glb'], [], folders).lane, 'vehicle:tram');
});

test('unknown branches and malformed lane names flag everything', () => {
  for (const b of ['feature/x', 'HEAD', 'tile/foo', 'tile/', 'core/', 'vehicle/Bad Name']) {
    const r = checkScope(b, ['apps/a.ts']);
    assert.equal(r.lane, 'unknown', b);
    assert.deepEqual(r.violations, ['apps/a.ts'], b);
  }
});

test('paths are normalised and deduplicated', () => {
  const r = checkScope('refs/heads/tile/+0_+0', ['./town/tiles/+0_+0/tile.tsx', 'apps/a.ts', 'apps/a.ts', '']);
  assert.equal(r.lane, 'tile:+0_+0');
  assert.deepEqual(r.violations, ['apps/a.ts']);
});

test('no changes, no violations', () => {
  assert.deepEqual(checkScope('core/server', []).violations, []);
});

test('every lane may tell its news', () => {
  for (const b of ['tile/+0_+0', 'core/hall', 'vehicle/tram']) assert.deepEqual(checkScope(b, ['news/diskgolf.json', 'news/diskgolf.jpg', 'news/diskgolf.small.jpg']).violations, [], b);
  assert.deepEqual(checkScope('tile/+0_+0', ['news/run.sh', 'news/a/b.json']).violations, ['news/a/b.json', 'news/run.sh']);
});

test('tile lane with a word after the id: the same tile, nothing else', () => {
  const r = checkScope('tile/-1_-2-darts', [
    'town/tiles/-1_-2/buildings/w50059521/layout.ts',
    'town/tiles/-1_-2/tile.gen.json',
    'town/tiles/-1_-3/tile.tsx',
    'town/tiles/-1_-2-darts/tile.tsx',
    'apps/client/src/main.ts',
    'news/dart-i-lokstallarna.json',
  ]);
  assert.equal(r.lane, 'tile:-1_-2');
  assert.deepEqual(r.violations, ['apps/client/src/main.ts', 'town/tiles/-1_-2-darts/tile.tsx', 'town/tiles/-1_-2/tile.gen.json', 'town/tiles/-1_-3/tile.tsx']);
  assert.deepEqual(checkScope('tile/+0_+0-ny-bro', ['town/tiles/+0_+0/tile.tsx']), { lane: 'tile:+0_+0', violations: [] });
});

test('tile lane: odd words after the id are no lane', () => {
  for (const b of ['tile/-1_-2-', 'tile/-1_-2--darts', 'tile/-1_-2-Darts', 'tile/-1_-2_darts', 'tile/-1_-2.darts', 'tile/-1_-2-9lives',
    'tile/-1_-2-+0_+0', 'tile/-1_-2/darts', 'tile/-1_-2-darts-', 'tile/-1_-2-dart s', 'tile/-1_-2-' + 'a'.repeat(25), 'tile/-1_-2darts']) {
    const r = checkScope(b, ['town/tiles/-1_-2/tile.tsx']);
    assert.equal(r.lane, 'unknown', b);
    assert.deepEqual(r.violations, ['town/tiles/-1_-2/tile.tsx'], b);
  }
  assert.deepEqual(tileBranch('-1_-2-darts'), { id: '-1_-2', word: 'darts' });
  assert.deepEqual(tileBranch('-1_-2-' + 'a'.repeat(24)), { id: '-1_-2', word: 'a'.repeat(24) });
  assert.deepEqual(tileBranch('+0_+0'), { id: '+0_+0' });
});

test('site lane: its own folder under town/sites, nothing else', () => {
  const r = checkScope('site/stenbrohult', ['town/sites/stenbrohult/site.ts', 'town/sites/stenbrohult/building.ts', 'town/sites/loshult/site.ts', 'town/tiles/+0_+0/tile.tsx', 'apps/client/x.ts', 'news/x.json']);
  assert.equal(r.lane, 'site:stenbrohult');
  assert.deepEqual(r.violations, ['apps/client/x.ts', 'town/sites/loshult/site.ts', 'town/tiles/+0_+0/tile.tsx']);
  assert.equal(checkScope('site/Bad Name', ['town/sites/x/site.ts']).lane, 'unknown');
});

test('core lanes leave the sites to their lanes', () => {
  assert.deepEqual(checkScope('core/light-sites', ['apps/client/src/world/light/sites.ts', 'town/sites/stenbrohult/site.ts']).violations, ['town/sites/stenbrohult/site.ts']);
});

// a kommun of 1 km by 1 km: x 0..1000, z -1000..0 (tiles +0_+0 to +3_+3), its east side 100 m into +4_+0
const BORDER = { rings: [[0, 0, 1100, 0, 1100, -1000, 0, -1000]] };
const gone = (files: string[], sites: Deletions['sites'] = {}): Deletions => ({ files, border: BORDER, sites });

test('core lane: may delete the files of a tile wholly outside the kommun', () => {
  const f = ['town/tiles/+9_+9/tile.tsx', 'town/tiles/+9_+9/buildings/w1/refs.md'];
  assert.deepEqual(checkScope('core/kommun-cut', f, [], [], gone(f)).violations, []);
});

test('core lane: may not change or add a file of a tile outside the kommun', () => {
  const f = ['town/tiles/+9_+9/tile.tsx', 'town/tiles/+9_+9/new.ts'];
  assert.deepEqual(checkScope('core/kommun-cut', f, [], [], gone([])).violations, [...f].sort());
  // one deleted beside one changed: only the deletion passes
  assert.deepEqual(checkScope('core/kommun-cut', f, [], [], gone(['town/tiles/+9_+9/tile.tsx'])).violations, ['town/tiles/+9_+9/new.ts']);
  assert.deepEqual(checkScope('core/kommun-cut', f).violations, [...f].sort());
});

test('core lane: may not delete files of a tile inside the kommun or on its border', () => {
  // inside; the border through it with its middle outside; the border along its edge; the kommun's corner on its corner
  const f = ['town/tiles/+1_+1/tile.tsx', 'town/tiles/+4_+1/tile.tsx', 'town/tiles/-1_+1/tile.tsx', 'town/tiles/-1_-1/tile.tsx'];
  assert.deepEqual(checkScope('core/kommun-cut', f, [], [], gone(f)).violations, [...f].sort());
  assert.equal(tileOutside(BORDER, '+5_+1'), true);
  assert.equal(tileOutside(BORDER, '-2_+1'), true);
  // a border that lies all within one tile, off its middle
  assert.equal(tileOutside({ rings: [[10, -10, 20, -10, 20, -20]] }, '+0_+0'), false);
  // no border, no tile id: nothing may go
  assert.equal(tileOutside({ rings: [] }, '+9_+9'), false);
  assert.equal(tileOutside(BORDER, '..'), false);
});

test('core lane: a site may go only when its place is well outside the kommun and known', () => {
  const at: Deletions['sites'] = { far: [2000, -500], near: [1300, -500], inside: [500, -500] };
  const f = ['far', 'inside', 'near', 'unknown', 'constructor'].map((n) => `town/sites/${n}/site.ts`).sort();
  assert.deepEqual(checkScope('core/kommun-cut', f, [], [], gone(f, at)).violations, f.filter((x) => !x.includes('/far/')));
  assert.deepEqual(checkScope('core/kommun-cut', ['town/sites/far/site.ts'], [], [], gone([], at)).violations, ['town/sites/far/site.ts']);
});

test('deletions outside the kommun: core lanes only, and generated files as before', () => {
  const f = ['town/tiles/+9_+9/tile.tsx'];
  for (const b of ['tile/+0_+0', 'site/far', 'vehicle/tram', 'feature/x']) assert.deepEqual(checkScope(b, f, [], [], gone(f)).violations, f, b);
  const gen = ['town/tiles/+9_+9/tile.gen.json'];
  assert.deepEqual(checkScope('core/kommun-cut', gen, [], [], gone(gen)).violations, gen);
});

test('a site\'s place is read only where it is written in plain numbers', () => {
  assert.deepEqual(sitePlace('export const site: Site = {\n    where: [-1430, 5404],\n};'), [-1430, 5404]);
  assert.equal(sitePlace('export const site: Site = {\n    where: [COTTAGE.x, COTTAGE.z],\n};'), null);
  assert.equal(sitePlace(''), null);
});
