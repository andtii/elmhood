import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST, STREETS, deepInWay, middled, moveHouses, offsets, roofAt, touching, type Fit } from './house-offsets.ts';
import type { OsmData, XZ } from './osm.ts';

const box = (x: number, z: number, w = 10, h = 8): XZ[] => [[x, z], [x + w, z], [x + w, z + h], [x, z + h]];
/** Lies `d` off against the streets. */
const house = (id: string, x: number, z: number, d: XZ | null, o: Partial<Fit> = {}): Fit =>
  ({ id, ring: box(x, z), area: 80, s: d && [d[0] + STREETS[0], d[1] + STREETS[1]], fit: 0.8, ...o });
const street = (d: XZ = [0, -2]) => [0, 1, 2, 3, 4, 5].map((i) => house(`w${i}`, i * 14, 0, d));
const has = (all: Record<string, XZ>, some: Record<string, XZ>) => { for (const [k, d] of Object.entries(some)) assert.deepEqual(all[k], d, k); };
const of = (l: { moves: { id: string; d: XZ }[] }) => Object.fromEntries(l.moves.map((m) => [m.id, m.d]));

test('each goes by its own fit, less what the streets lie off', () => {
  has(of(offsets(street(), [])), { w0: [0, -2], w5: [0, -2] });
});

test('a weak fit and an odd one take their neighbours\' median', () => {
  const l = street();
  l[2] = house('w2', 28, 0, [2, 2], { fit: 0.3 }); l[3] = house('w3', 42, 0, [3, 1], { fit: 0.7 });
  const { moves, listed } = offsets(l, []);
  has(of({ moves }), { w2: [0, -2], w3: [0, -2] });
  assert.equal(moves.find((m) => m.id === 'w3')!.by, 'near');
  assert.ok(listed.join().includes('w3'));
});

test('one that would go another way than its street does so only when its own fit is sure', () => {
  // (1.8 m from its neighbours' way, as where a building the map lacks stands beside it)
  const at = (fit: number) => { const l = street(); l[2] = house('w2', 28, 0, [-1.8, 0], { fit }); return of(offsets(l, [])).w2!; };
  has({ w2: at(0.7) }, { w2: [0, -2] });
  assert.ok(at(0.8)[0] < -1.5);
});

test('a garage with no sure fit goes with the house it stands by, not with the street', () => {
  // (2 m beside w5, which goes another way than the rest, and surely)
  const l = [...street(), house('garage', 82, 0, null, { area: 20 })];
  l[5] = house('w5', 70, 0, [1.8, -1], { fit: 0.9 });
  const m = of(offsets(l, []));
  assert.deepEqual(m.garage, m.w5);
  assert.notDeepEqual(m.garage, m.w4);
});

test('a lone one without a fit stays', () => { assert.deepEqual(offsets([house('w0', 0, 0, null)], []).moves, []); });

test('those that touch move as one, by the largest; with one made by hand none does', () => {
  const l = [...street(), house('shed', 80, 0, [0, -1], { area: 20 })];
  assert.deepEqual(touching(l).at(-1), [5, 6]);
  has(of(offsets(l, [])), { w5: [0, -2], shed: [0, -2] });
  l[6]!.is = 'hand';
  assert.equal(of(offsets(l, [])).w5, undefined);
});

test('none goes farther than MOST, and it is told', () => {
  const { moves, listed } = offsets(street([0, -4]), []);
  for (const m of moves) assert.ok(Math.hypot(...m.d) <= MOST + 0.01);
  assert.equal(listed.length, 6);
});

test('one drawn right in a street drawn wrong stays, when its own fit is sure', () => {
  const l = street([0, -3]); l[2] = house('w2', 28, 0, [0.2, 0]);
  assert.equal(of(offsets(l, [])).w2, undefined);
});

test('a house goes by the middle of the laser and Lantmäteriet; one that only one of them has by that, less half of what they differ by there', () => {
  const l = street().map((h) => ({ ...h, theirs: [0.4, -1] as XZ })), near = (id: string) => of(offsets(middled(l), []))[id]!.map((v) => Math.round(v * 100) / 100);
  l[1] = { ...l[1]!, theirs: null as unknown as XZ };                    // the laser alone
  l[4] = { ...l[4]!, s: null, fit: 0 };                                  // Lantmäteriet alone
  for (const id of ['w0', 'w1', 'w3', 'w4']) assert.deepEqual(near(id), [0.2, -1.5], id);
  l[1] = { ...l[0]!, id: 'w1', ring: l[1]!.ring };
  l[3] = { ...l[3]!, theirs: [4, 3] };                                   // another house, or one built since
  assert.deepEqual(near('w3'), [0.2, -1.5]);
});

test('none ends up deeper in a street or another house than it was', () => {
  const way = { pts: [[-20, -4], [100, -4]] as XZ[], width: 6 };          // its edge 1 m from the walls
  const { moves, listed } = offsets(street(), [way]);
  for (const m of moves) assert.ok(deepInWay(box(+m.id[1]! * 14, 0).map(([x, z]): XZ => [x + m.d[0], z + m.d[1]]), way) <= 0.05);
  assert.ok(listed.join().includes('room for 50 %'));
  const l = [...street(), house('lm1', 14, -9.5, null, { is: 'lm' })];                 // a shed 1.5 m behind w1: half a metre into it is built onto it
  assert.deepEqual(of(offsets(l, [])).w1, [0, -2]);
  const thin = [...street(), { ...l[6]!, ring: [[16, -3], [22, -3], [22, -1.8], [16, -1.8]] as XZ[] }];   // a shed 1.2 m deep at 1.8 m: not swallowed
  assert.deepEqual(of(offsets(thin, [])).w1, [0, -2]);
  thin[6]!.ring = [[16, -2.2], [22, -2.2], [22, -1], [16, -1]];                          // at 1 m: 2 m would be over half of it
  assert.deepEqual(of(offsets(thin, [])).w1, [0, -1.5]);
  l[6] = house('w6', 14, -9.5, null, { is: 'hand' });                                  // another house, that stays
  assert.ok(Math.abs(of(offsets(l, [])).w1![1]) <= 1.55);
});

test('what is fastened to a house goes along, a junction doesn\'t', () => {
  const way = (id: string, highway: string, nodes: number[], pts: XZ[]) => ({ id, tags: { highway } as Record<string, string>, nodes, pts, closed: false });
  const osm: OsmData = {
    ways: [way('drive', 'service', [1, 2], [[5, 8.2], [5, 20]]), way('street', 'residential', [3, 2, 4], [[-30, 20], [5, 20], [30, 20]]), way('path', 'footway', [5, 6], [[0, 4], [-9, 4]])],
    areas: [{ id: 'w1', tags: { building: 'yes' }, outer: box(0, 0), holes: [] }, { id: 'w2', tags: { landuse: 'grass' }, outer: box(0, 0), holes: [] }],
    points: [{ id: 'n1', tags: { entrance: 'main' }, p: [5, 8] }], nodePos: new Map(),
  };
  // the graph's nodes share their points with the ways, and a house may share one with the path that ends at it
  osm.nodePos.set(1, osm.ways[0]!.pts[0]!); osm.areas[0]!.outer[3] = osm.ways[2]!.pts[0]!; osm.areas[0]!.outer[3]![1] = 8;
  assert.equal(moveHouses(osm, [{ id: 'w1', d: [0, -2] }]), 1);
  assert.deepEqual(osm.areas[0]!.outer[0], [0, -2]); assert.deepEqual(osm.areas[1]!.outer[0], [0, 0]);
  assert.deepEqual(osm.ways[0]!.pts, [[5, 6.2], [5, 20]]); assert.deepEqual(osm.ways[1]!.pts[1], [5, 20]);
  assert.deepEqual(osm.ways[2]!.pts[0], [0, 6]); assert.deepEqual(osm.areas[0]!.outer[3], [0, 6]); assert.deepEqual(osm.nodePos.get(1), [5, 6.2]); assert.deepEqual(osm.points[0]!.p, [5, 6]);
});

test('a roof beside its outline is found, a tree at its side or not', () => {
  const hits = (tree: boolean) => { const l = []; for (let x = -7.9; x < 18; x += 0.3) for (let z = -8.9; z < 16; z += 0.3) {
    const on = x > -0.9 && x < 9.1 && z > -2.4 && z < 5.6, up = on || (tree && Math.hypot(x - 12, z - 6) < 2.5);
    l.push({ x, z, y: up ? 104 : 100, ground: !up });
  } return l; };
  for (const tree of [false, true]) { const r = roofAt(box(0, 0), hits(tree))!; assert.deepEqual(r.s, [-1, -2.5]); assert.ok(r.fit > 0.85); }
});
