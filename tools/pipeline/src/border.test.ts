// The world's end at the kommun's border (border.ts): how the scenery outside is cut, on made-up lines, and that nothing
// the repository holds lies farther out than it may.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeMid } from '../../../apps/client/src/world/mid/format.ts';
import { BEYOND, boxOutsideBy, cutLine, cutRail, cutRoads, farPieces, loadBorder, wanted, within } from './border.ts';
import { loadRegion } from './area.ts';
import { TOWN } from './paths.ts';

// a kommun of 10 x 10 km round the origin
const K = { rings: [[-5000, -5000, 5000, -5000, 5000, 5000, -5000, 5000]] };

test('a line is cut where it leaves what is kept, and goes on where it comes back', () => {
  const inside = (x: number) => Math.abs(x) <= 100;
  assert.deepEqual(cutLine([[0, 0], [50, 0]], inside), [[[0, 0], [50, 0]]]);
  const [a, b] = cutLine([[0, 0], [300, 0], [300, 50], [0, 50]], inside);
  assert.ok(Math.abs(a!.at(-1)![0] - 100) < 0.02 && a!.at(-1)![1] === 0);
  assert.ok(Math.abs(b![0]![0] - 100) < 0.02 && b![0]![1] === 50);
  assert.deepEqual(b!.at(-1), [0, 50]);
  assert.deepEqual(cutLine([[200, 0], [300, 0]], inside), []);
});

test('roads end BEYOND.roads past the border; a bridge is kept whole or not at all; a road inside keeps its bytes', () => {
  const road = (p: number[], o = {}) => ({ k: 'tertiary', p: p.map((v) => v * 10), ...o });
  const own = road([0, 0, 0, 4000]);
  const [same, out, deck, ...rest] = cutRoads([own, road([0, 4000, 0, 9000]), road([0, 5550, 0, 5650], { b: 'over' }), road([0, 5700, 0, 5750], { b: 'over' }), road([0, 8000, 0, 9000])], K);
  assert.equal(same, own);
  assert.ok(Math.abs(out!.p.at(-1)! / 10 - 5000 - BEYOND.roads) < 1);
  assert.equal(deck!.p.at(-1), 56500);
  assert.deepEqual(rest, []);
});

test('the railway ends BEYOND.line past the border: the main track in a portal there, what hung on to it only out there gone; cut again it is the same', () => {
  const node = (id: string, z: number) => ({ id, x: 0, y: 0, z }), end = 5000 + BEYOND.line;
  const edge = (id: string, from: string, to: string, z: number[], kind = 'main') => ({ id, from, to, kind, pts: z.map((v): [number, number, number] => [0, v / 1000, v]) });
  const nodes = [node('a', 0), node('b', 4000), node('c', 9000), node('d', 10000), node('e', 6000), node('f', 6500)];
  // the main track south, and a siding out there that touches nothing inside
  const edges = [edge('m1', 'a', 'b', [0, 4000]), edge('m2', 'c', 'b', [9000, 6000, 4000]), edge('m3', 'c', 'd', [9000, 10000]), edge('s', 'e', 'f', [6000, 6500], 'side')];
  const net = cutRail(nodes, edges, [{ node: 'd', side: 'S', edge: 'm3' }], K);
  assert.deepEqual(net.edges.map((e) => e.id), ['m1', 'm2']);
  const m2 = net.edges[1]!;
  assert.deepEqual([m2.from, m2.to], ['bm2', 'b']);
  assert.ok(Math.abs(m2.pts[0]![2] - end) < 0.05 && Math.abs(m2.pts[0]![1] - end / 1000) < 0.02);
  assert.deepEqual(net.portals, [{ node: 'bm2', side: 'S', edge: 'm2' }]);
  assert.deepEqual(net.nodes.map((n) => n.id), ['a', 'b', 'bm2']);
  const again = cutRail(net.nodes, net.edges, net.portals, K);
  assert.deepEqual([again.nodes, again.edges, again.portals, again.cut], [net.nodes, net.edges, net.portals, []]);
});

test('a run is for the blocks named, for those with no file yet, or for all', () => {
  const file = (id: string) => (id === '0_0' ? import.meta.filename : `/nowhere/${id}`), of = (...args: string[]) => ['0_0', '1_0', '-1_2'].filter(wanted(['node', 'x.ts', ...args], file));
  assert.deepEqual(of(), ['0_0', '1_0', '-1_2']);
  assert.deepEqual(of('--new'), ['1_0', '-1_2']);
  assert.deepEqual(of('osm', '-1_2'), ['-1_2']);
  assert.deepEqual(of('osm', '-1_2 1_0'), ['1_0', '-1_2']);   // (a shell may hand over a list as one word)
});

test('how near a square comes to the kommun', () => {
  assert.equal(boxOutsideBy(K, { minX: 0, maxX: 5000, minZ: 0, maxZ: 5000 }), 0);
  assert.equal(boxOutsideBy(K, { minX: 10000, maxX: 15000, minZ: 0, maxZ: 5000 }), 5000);
});

// ---------- what is committed ----------

const k = loadBorder(), FAR = join(TOWN, 'far');
const read = (...f: string[]) => JSON.parse(readFileSync(join(TOWN, ...f), 'utf8'));
const areas = readdirSync(join(TOWN, 'areas'));
/** Those of `list` that lie more than `m` outside the kommun. */
const out = (list: { n: string; x: number; z: number }[], m = 0) => list.filter((p) => !within(k, p.x, p.z, m)).map((p) => `${p.n} (${Math.round(p.x)}, ${Math.round(p.z)})`).slice(0, 5);

test('the towns, their tiles, places and addresses, the stations, the stops and the sites lie in the kommun', () => {
  const region = loadRegion() as ReturnType<typeof loadRegion> & { towns: { name: string; x: number; z: number }[] };
  assert.deepEqual(out(region.towns.map((t) => ({ n: t.name, ...t }))), []);
  const tiles = readdirSync(join(TOWN, 'tiles')).filter((t) => /^[+-]\d+_[+-]\d+$/.test(t)).map((t) => { const [tx, ty] = t.split('_').map(Number); return { n: t, x: 250 * tx! + 125, z: -250 * ty! - 125 }; });
  assert.ok(tiles.length > 400);
  // (a tile on the border has its part in it)
  assert.deepEqual(tiles.filter((t) => boxOutsideBy(k, { minX: t.x - 125, maxX: t.x + 125, minZ: t.z - 125, maxZ: t.z + 125 }, 25) > 0).map((t) => t.n), []);
  const of = (name: string) => [[name], ...areas.map((a) => ['areas', a, name])].filter((f) => existsSync(join(TOWN, ...f))).map((f) => read(...f));
  const places = of('places.gen.json').flatMap((f) => f.places.map((p: { name: string; x: number; z: number }) => ({ n: p.name, x: p.x, z: p.z })));
  assert.ok(places.length > 200);
  assert.deepEqual(out(places), []);
  assert.deepEqual(out(of('addresses.gen.json').flatMap((f) => f.addresses.map((a: { a: string; x: number; z: number }) => ({ n: a.a, x: a.x, z: a.z })))), []);
  assert.deepEqual(out(read('line.gen.json').stops.map((s: { station: string; a: [number, number] }) => ({ n: s.station, x: s.a[0], z: s.a[1] }))), []);
  const lines = readdirSync(join(TOWN, 'bus-lines')).map((f) => read('bus-lines', f));
  assert.deepEqual(out([...of('buses.json'), ...lines].flatMap((t) => t.stops.map((s: { name: string; x: number; z: number }) => ({ n: s.name, x: s.x, z: s.z })))), []);
  const names = read('far', 'names.json');
  assert.deepEqual(out([...names.places, ...names.roads].map((p: { n?: string; x: number; z: number }) => ({ n: p.n ?? '', x: p.x, z: p.z }))), []);
});

test('the scenery outside ends where it should: ground that is seen, houses, roads, buses, the links and the railway', () => {
  const kept = new Set(farPieces(loadRegion(), k).map((p) => p.id)), at = (n: string, p: number[], s = 2, f = 1) => { const l: { n: string; x: number; z: number }[] = []; for (let i = 0; i + 1 < p.length; i += s) l.push({ n, x: p[i]! / f, z: p[i + s - 1]! / f }); return l; };
  let houses = 0;
  for (const f of readdirSync(FAR)) {
    const m = /^([frh])(-?\d+_-?\d+)\./.exec(f);
    if (!m) continue;
    assert.ok(kept.has(m[2]!), `${f} is farther out than one sees`);
    if (m[1] === 'f') assert.deepEqual(out(decodeMid(new Uint8Array(readFileSync(join(FAR, f)))).buildings.map((b) => ({ n: f, x: b.cx, z: b.cz })), BEYOND.houses), []);
    // (a bridge is kept whole)
    if (m[1] === 'r') assert.deepEqual(out(read('far', f).roads.filter((r: { b?: string }) => !r.b).flatMap((r: { p: number[] }) => at(f, r.p, 2, 10)), BEYOND.roads + 1), []);
    if (m[1] === 'h') { const l = read('far', f).houses as { o: number[] }[]; houses += l.length; assert.deepEqual(out(l.map((h) => ({ n: f, x: h.o[0]! / 10, z: h.o[1]! / 10 })), BEYOND.houses), []); }
  }
  // every square one sees from inside is there, and the region's box holds all of the kommun
  for (const id of kept) assert.ok(existsSync(join(FAR, `f${id}.bin`)), id);
  const box = loadRegion();
  assert.ok(box.minX <= k.minX && box.maxX >= k.maxX && box.minZ <= k.minZ && box.maxZ >= k.maxZ);
  assert.ok(houses > 1000);
  assert.deepEqual(out(read('line.gen.json').edges.flatMap((e: { id: string; pts: number[][] }) => e.pts.map((p) => ({ n: e.id, x: p[0]!, z: p[2]! }))), BEYOND.line + 1), []);
  assert.deepEqual(out(read('links.gen.json').graphs.flatMap((g: { edges: { id: string; pts: number[][] }[] }) => g.edges.flatMap((e) => e.pts.map((p) => ({ n: e.id, x: p[0]!, z: p[1]! })))), BEYOND.roads + 1), []);
  for (const f of readdirSync(join(TOWN, 'bus-lines'))) assert.deepEqual(out(read('bus-lines', f).shapes.flatMap((s: { pts: number[] }) => at(f, s.pts)), BEYOND.roads), []);
});

test('every trail of the map is in the kommun somewhere', () => {
  for (const t of read('trails.gen.json').trails as { name: string; lines: number[][] }[]) assert.ok(t.lines.some((l) => l.some((_, i) => i % 2 === 0 && within(k, l[i]!, l[i + 1]!))), t.name);
});
