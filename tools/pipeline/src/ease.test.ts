// Where the ground between the towns goes from the old source to the new (ease.ts), and the line's heights on
// measured ground (rail.ts): the bed followed, bridges' pits filled, nothing moved where a town keeps the old.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EASE, HILL_EASE, KEEP, KEEP_LAKE, hillShare, oldShare, reaches } from './ease.ts';
import { easeDem, mapDem, meanDem, type Dem } from './dem.ts';
import { EXTENT_PAD, RAIL_ABOVE_BED, regroundLine, type RailEdge, type RailNode } from './rail.ts';

const town = { minX: 0, maxX: 1000, minZ: 0, maxZ: 1000 };
const lake = (x0: number, x1: number, z0: number, z1: number) => { const l: [number, number][] = []; for (let x = x0 + 5; x < x1; x += 10) for (let z = z0 + 5; z < z1; z += 10) l.push([x, z]); return l; };
const flat = (source: string, h: number): Dem => ({ source, height: () => h });

test('all the old ground round a town that keeps it, none from 900 m, and no step between', () => {
  assert.ok(KEEP >= EXTENT_PAD, 'its tracks end inside what is kept');
  const s = oldShare([town]);
  for (const [x, z] of [[500, 500], [1000 + KEEP, 500], [-200, -200]] as const) assert.equal(s(x, z), 1);
  for (const [x, z] of [[1001 + KEEP + EASE, 500], [5000, 5000]] as const) assert.equal(s(x, z), 0);
  for (let x = 1000; x < 2000; x += 10) assert.ok(s(x, 500) >= s(x + 10, 500) && s(x, 500) - s(x + 10, 500) < 0.04, `${x}`);
  assert.equal(oldShare([])(0, 0), 0);
});

test('a lake that lies on both grounds keeps the old whole, its shores with it, and a lake by that one too', () => {
  const near = lake(1500, 4000, 400, 600), next = lake(4400, 4600, 400, 600), far = lake(8000, 8500, 400, 600), s = oldShare([town], [far, next, near]);
  for (const [x, z] of [...near, ...next]) assert.equal(s(x, z), 1);
  assert.equal(s(3000, 600 + KEEP_LAKE - 6), 1);
  assert.equal(s(3000, 600 + KEEP_LAKE + EASE), 0);
  for (const [x, z] of far) assert.equal(s(x, z), 0);
  for (let z = 600; z < 1400; z += 10) assert.ok(s(3000, z) - s(3000, z + 10) < 0.05 && s(3000, z) >= s(3000, z + 10), `${z}`);
});

test('an eased ground is the one, the other or between; a rule holds in both its parts', () => {
  const e = easeDem(flat('old', 10), flat('new', 20), (x) => x);
  assert.deepEqual([e.height(1, 0), e.height(0, 0), e.height(0.25, 0)], [10, 20, 17.5]);
  const up = mapDem(e, (h) => h + 1);
  assert.deepEqual([up.height(1, 0), up.height(0, 0), up.eased!.from.height(9, 9), up.eased!.to.height(9, 9)], [11, 21, 11, 21]);
  // where one has no say it isn't asked (Lantmäteriet's throws where it has no cell)
  const none: Dem = { source: 'none', height() { throw new Error('asked'); } };
  assert.equal(easeDem(flat('old', 10), none, () => 1).height(0, 0), 10);
  assert.ok(Math.abs(meanDem({ source: 's', height: (x) => x }, 20, 10).height(7, 0) - 7) < 1e-9);
});

// a track of 3 km in two ways, with a siding; its ground a bed on a hill, with pits where bridges are
const hill = (x: number) => 100 + 10 * Math.sin(x / 900);
const pts = (x0: number, x1: number, z: number) => Array.from({ length: (x1 - x0) / 10 + 1 }, (_, i): [number, number, number] => [x0 + i * 10, 50, z]);
const edge = (id: string, from: string, to: string, p: [number, number, number][], kind = 'main') => ({ id, way: id.split(':')[0], from, to, kind, electrified: true, len: p.length * 10, pts: p }) as RailEdge;
const line = {
  nodes: [['a', 0], ['b', 1500], ['c', 3000]].map(([id, x]) => ({ id, x, y: 50, z: 0 }) as RailNode),
  edges: [edge('w2:0', 'b', 'c', pts(1500, 3000, 0)), edge('w1:0', 'a', 'b', pts(0, 1500, 0))],
};
const bed: Dem = { source: 'lantmateriet', height: (x) => hill(x) - (x % 700 > 340 && x % 700 < 370 ? 5 : 0) + 0.05 * Math.sin(x * 3) };

test('on measured ground the rail follows its bed, over the pits of bridges', () => {
  const now = regroundLine(line, bed, []);
  for (const e of now.edges) for (const [x, y] of e.pts) if (x > 100 && x < 2900) assert.ok(Math.abs(y - hill(x) - RAIL_ABOVE_BED) < 0.12, `${x}: ${y}, bed ${hill(x)}`);
  // a node has the height of the tracks that meet there, and nothing but heights has changed
  assert.equal(now.nodes[1]!.y, now.edges[0]!.pts[0]![1]);
  assert.equal(now.nodes[1]!.y, now.edges[1]!.pts.at(-1)![1]);
  const bare = (l: typeof line) => ({ n: l.nodes.map((n) => ({ ...n, y: 0 })), e: l.edges.map((e) => ({ ...e, pts: e.pts.map((p) => [p[0], p[2]]) })) });
  assert.deepEqual(bare(now), bare(line));
});

test('where a town keeps the old ground the rails stay to the centimetre, and go over without a step', () => {
  const share = oldShare([{ minX: -500, maxX: 600, minZ: -100, maxZ: 100 }]);
  const now = regroundLine(line, easeDem(flat('old', 49.35), bed, share), []);
  for (const e of now.edges) e.pts.forEach(([x, y], i) => {
    if (x <= 600 + KEEP) assert.equal(y, 50);
    else if (x >= 600 + KEEP + EASE) assert.ok(Math.abs(y - hill(x) - RAIL_ABOVE_BED) < 0.12 || x > 2900);
    if (i) assert.ok(Math.abs(y - e.pts[i - 1]![1]) < 2.5, `${x}`);
  });
  // and made again from its own result it is the same
  assert.deepEqual(regroundLine(now, easeDem(flat('old', 49.35), bed, share), []), now);
});

test('a town on the new ground is eased only where a held lake reaches into its own tiles', () => {
  // the old town at 0..1000; a lake from 1500 east, held by it; towns on the new ground beside the lake and away
  const lakeBy = lake(1500, 4000, 400, 600), s = oldShare([town], [lakeBy]);
  const shore = { minX: 3000, maxX: 4000, minZ: 700, maxZ: 1500 };          // its tiles reach the lake's shore
  const near = { minX: 3000, maxX: 4000, minZ: 600 + KEEP_LAKE + EASE + 10, maxZ: 2500 }; // just past the ease
  const away = { minX: 9000, maxX: 9500, minZ: 9000, maxZ: 9500 };
  assert.equal(reaches(s, shore, 0, 25), true);
  assert.equal(reaches(s, near, 0, 25), false, 'its tiles alone decide, not the land round them');
  assert.equal(reaches(s, near, 100, 25), true);
  assert.equal(reaches(s, away, 0, 25), false);
  assert.equal(reaches(oldShare([]), shore, 0, 25), false);
});

test('a made hill keeps the ground it was made on, eased into the new beyond its reach without a step', () => {
  const hill = { x: 100, z: -200, r: 150 }, share = hillShare([hill]);
  const at = (d: number) => share(hill.x + d, hill.z);
  for (const d of [0, 75, 149, 150]) assert.equal(at(d), 1);
  assert.equal(at(150 + HILL_EASE), 0);
  assert.equal(share(hill.x, hill.z - 150 - HILL_EASE - 1), 0);
  let last = 1;
  for (let d = 150; d <= 150 + HILL_EASE; d += 1) { const w = at(d); assert.ok(w <= last && last - w < 0.04, `${d} m: ${w}`); last = w; }
  // the ground over it: the old under the hill, the new beyond, between them a smooth mix
  const ground = easeDem(flat('old', 160), flat('new', 155), share);
  assert.equal(ground.height(hill.x, hill.z), 160);
  assert.equal(ground.height(hill.x + 300, hill.z), 155);
  assert.equal(hillShare([])(0, 0), 0);
});

test('a ground with a patch of the old keeps the new ground\'s name through its rules, so the rail goes by the new', () => {
  const patch = easeDem(flat('copernicus-glo30', 160), flat('lantmateriet', 155), hillShare([{ x: 0, z: 0, r: 10 }]), 'lantmateriet');
  assert.equal(patch.source, 'lantmateriet');
  assert.equal(mapDem(mapDem(patch, (h) => h + 1), (h) => h).source, 'lantmateriet');
  assert.equal(mapDem(patch, (h) => h + 1).height(0, 0), 161);
  // without a name it says it is both, as round the towns
  assert.equal(easeDem(flat('copernicus-glo30', 160), flat('lantmateriet', 155), () => 0).source, 'lantmateriet, copernicus-glo30 round the towns');
});
