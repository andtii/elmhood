import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bays, busStops, cycling, garageFronts, holds, lineDist, overlaps, BAY_L, BAY_W } from './streets.ts';
import type { OsmArea, OsmWay, XZ } from './osm.ts';
import type { RoadEdge, RoadGraph } from './roads.ts';

const edge = (id: string, from: string, to: string, kind: string, pts: XZ[], more: Partial<RoadEdge> = {}): RoadEdge =>
  ({ id, way: id.split(':')[0], from, to, kind, drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts, ...more });
const graph = (edges: RoadEdge[]): RoadGraph => {
  const at = new Map<string, XZ>();
  for (const e of edges) { at.set(e.from, e.pts[0]); at.set(e.to, e.pts[e.pts.length - 1]); }
  return { edges, nodes: [...at].map(([id, [x, z]]) => ({ id, x, z, deg: 0 })) };
};
// a main street running east, a side street coming up to it from the south (+z)
const tee = (side: string) => graph([
  edge('m:0', 'w', 'x', 'tertiary', [[-50, 0], [0, 0]]), edge('m:1', 'x', 'e', 'tertiary', [[0, 0], [50, 0]]),
  edge('s:0', 'x', 's', side, [[0, 0], [0, 40]]),
]);

test('a smaller street gives way to a main one, on its own half, at the main one\'s edge', () => {
  const [h, ...rest] = holds(tee('residential'), [], []);
  assert.equal(rest.length, 0);
  assert.equal(h.k, 'yield');
  assert.equal(Math.abs(h.a), 3.142);           // cars head north (-z)
  assert.ok(h.p[0] > 1 && h.p[0] < 2.3, `in the right-hand lane: ${h.p}`);
  assert.ok(h.p[1] > 3.25 + 0.5 && h.p[1] < 5, `at the edge of the main street: ${h.p}`);
});

test('streets of the same size give way from the right: no line', () => {
  assert.deepEqual(holds(tee('tertiary'), [], []), []);
  const small = graph(tee('residential').edges.map((e) => ({ ...e, kind: 'residential' })));
  assert.deepEqual(holds(small, [], []), []);
});

test('a mapped give-way node replaces the one the rules would add, and knows its direction', () => {
  const way: OsmWay = { id: 's', tags: { highway: 'residential' }, nodes: [1, 2, 3], pts: [[0, 0], [0, 8], [0, 40]], closed: false };
  const list = holds(tee('residential'), [{ id: 'n2', tags: { highway: 'stop', direction: 'backward' }, p: [0, 8] }], [way]);
  assert.equal(list.length, 1);
  assert.equal(list[0].k, 'stop');
  assert.equal(list[0].p[1], 8);
  assert.equal(Math.abs(list[0].a), 3.142);
  const away = holds(tee('residential'), [{ id: 'n2', tags: { highway: 'give_way', direction: 'forward' }, p: [0, 8] }], [way]);
  assert.equal(away[0].a, 0);                   // heading the other way
});

test('every way into a roundabout gives way, the ways out do not', () => {
  const ring = { roundabout: true, oneway: true };
  const g = graph([
    edge('r:0', 'a', 'b', 'tertiary', [[0, 10], [10, 0]], ring), edge('r:1', 'b', 'a', 'tertiary', [[10, 0], [0, 10]], ring),
    edge('in:0', 'p', 'a', 'secondary', [[0, 60], [0, 10]], { oneway: true }), edge('out:0', 'b', 'q', 'secondary', [[10, 0], [60, 0]], { oneway: true }),
  ]);
  const list = holds(g, [], []);
  assert.deepEqual(list.map((h) => h.id), ['a-in:0']);
  assert.ok(list[0].w > 5);                     // the whole width of a one-way
});

const lot = (id: string, outer: XZ[], tags: Record<string, string> = {}): OsmArea => ({ id, tags: { amenity: 'parking', ...tags }, outer, holes: [] });
const rect = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

test('a strip along a street gets bays across it, noses away, and asphalt up to the street', () => {
  const street = edge('m:0', 'w', 'e', 'residential', [[-60, 0], [60, 0]]);
  const { rows, aprons } = bays({ areas: [lot('p', rect(0, 4.5, 25, 9.5), { parking: 'street_side', orientation: 'perpendicular' })], roads: [street], buildings: [] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].at.length, 10);
  for (const [, z, a] of rows[0].at) { assert.ok(z > 6.5 && z < 7.1); assert.equal(a, 0); } // nose south, off the street
  assert.equal(aprons.length, 1);
  assert.ok(aprons[0].ring.some(([, z]) => z === 0));
});

test('parallel bays face the way the traffic beside them goes', () => {
  const street = edge('m:0', 'w', 'e', 'residential', [[-60, 0], [60, 0]]);
  const { rows } = bays({ areas: [lot('p', rect(0, 3.3, 24, 5.5), { parking: 'street_side' })], roads: [street], buildings: [] });
  assert.equal(rows[0].kind, 'parallel');
  assert.equal(rows[0].at.length, 4);
  // south side of an east-west street: traffic there goes east (keeping right)
  for (const [, , a] of rows[0].at) assert.ok(Math.abs(a - Math.PI / 2) < 0.01);
});

test('a lot has rows on both sides of its aisle, off the aisle, in no building and not on top of each other', () => {
  const aisle = edge('a:0', 'p', 'q', 'service', [[0, 0], [40, 0]], { width: 3.5 });
  const house = rect(0, 4, 12, 12);
  const { rows } = bays({ areas: [lot('p', rect(-1, -9, 41, 9))], roads: [aisle], buildings: [house] });
  const at = rows[0].at;
  assert.ok(at.length > 20, `${at.length}`);
  assert.ok(at.some(([, z]) => z < 0) && at.some(([, z]) => z > 0));
  for (const [x, z] of at) {
    assert.ok(Math.abs(z) - BAY_L / 2 > 2.5);
    assert.ok(!(z > 1.5 && x < 12 + BAY_W / 2 - 0.5), `in the house: ${x},${z}`);
  }
  const box = ([x, z, a]: [number, number, number]) => ({ c: [x, z] as XZ, ux: Math.sin(a), uz: Math.cos(a), hu: BAY_L / 2, hv: BAY_W / 2 });
  for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) assert.ok(!overlaps(box(at[i]), box(at[j])));
});

test('a lane line goes beside the street; a divided path\'s line stops at the streets it crosses', () => {
  const way = (id: string, tags: Record<string, string>): OsmWay => ({ id, tags, nodes: [], pts: [], closed: false });
  const g = graph([edge('m:0', 'w', 'e', 'tertiary', [[0, 0], [100, 0]]), edge('f:0', 's', 'n', 'path', [[50, 40], [50, -40]], { drivable: false, width: 2 })]);
  const { lines, syms } = cycling([way('m', { 'cycleway:right': 'lane' }), way('f', { highway: 'path', segregated: 'yes', bicycle: 'designated' })], g);
  assert.equal(lines.length, 3);
  assert.ok(lines[0].pts.every(([, z]) => z > 1 && z < 3));
  for (const l of lines.slice(1)) for (const p of l.pts) assert.ok(lineDist(p, g.edges[0].pts) > 3.25);
  assert.ok(syms.some((s) => s.k === 'walk') && syms.every((s) => s.k !== 'walk' || Math.abs(s.p[1]) > 5));
});

test('BUSS stands in the lane the buses use', () => {
  const g = graph([edge('m:0', 'w', 'e', 'tertiary', [[0, 0], [100, 0]])]);
  const stops = [{ id: '1', name: 'Skolan', code: '', x: 50, z: 4, deps: 1, pole: [] }];
  const trip = (sh: number) => ({ id: `${sh}`, r: 0, svc: 0, head: '', sh, start: 0, c: [0, 0, 0, 50], hs: [''] });
  const shapes = [{ pts: [0, 0, 100, 0] }, { pts: [100, 0, 0, 0] }];
  assert.ok(busStops({ stops, shapes, trips: [trip(0)] }, g)[0].p[1] > 0);  // eastbound: south side
  assert.ok(busStops({ stops, shapes, trips: [trip(1)] }, g)[0].p[1] < 0);
});

test('a lot with no aisle: as many rows as fit across its depth, each backing into an aisle', async () => {
  const { rowPlan, LOT_AISLE: AISLE, BAY_L: L } = await import('./streets.ts');
  const count = (W: number) => rowPlan(W).length;
  assert.equal(count(4), 0);
  assert.equal(count(7.5), 1);
  assert.equal(count(2 * L + AISLE), 2);
  assert.equal(count(25), 2);
  assert.equal(count(3 * L + 2 * AISLE), 3);
  // the 31 m deep lot by Coop in Lönsboda: four rows, two aisles (it had two rows and an empty middle)
  assert.equal(count(31), 4);
  assert.equal(count(60), 7);
  assert.equal(count(4 * AISLE + 8 * L), 8);
  for (let W = 5; W < 80; W += 0.25) for (const inward of [false, true]) {
    const rows = rowPlan(W, L, inward);
    assert.equal(rows.length, count(W));
    // against the sides, or (inward) as far from one as from the other
    if (rows.length > 1) assert.ok(inward ? Math.abs(rows[0][0] - (W - rows[rows.length - 1][0])) < 1e-6 || rows[rows.length - 1][1] < 0 : Math.abs(rows[0][0] - L / 2) < 1e-6, `W ${W}: the rows stand wrong`);
    // inside the lot, and never on top of one another
    for (const [v] of rows) assert.ok(v - L / 2 >= -1e-6 && v + L / 2 <= W + 1e-6, `W ${W}: a row past the side`);
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i][0] - rows[i - 1][0] >= L - 1e-6, `W ${W}: rows overlap`);
    // a row's cars back out into an aisle: the strip on that side is free for AISLE m (or the lot's own side, for a lone row)
    for (const [v, side] of rows) {
      if (rows.length === 1) continue;
      const front = side < 0 ? v + L / 2 : v - L / 2, end = front - side * AISLE;
      assert.ok(end >= -1e-6 && end <= W + 1e-6, `W ${W}: no room for its aisle`);
      assert.ok(!rows.some(([u]) => u !== v && Math.min(front, end) < u + L / 2 - 1e-6 && Math.max(front, end) > u - L / 2 + 1e-6), `W ${W}: a row stands in the aisle of the row at ${v}`);
    }
  }
});

test('no bay stands across a fence or a railing', async () => {
  const { crosses } = await import('./streets.ts');
  const box = { c: [0, 0] as XZ, ux: 1, uz: 0, hu: 2.5, hv: 1.25 };
  assert.ok(crosses(box, [[-5, 0], [5, 0]]));               // straight through
  assert.ok(crosses(box, [[0, -5], [0, 5]]));
  assert.ok(!crosses(box, [[-5, 2], [5, 2]]));               // beside it
  assert.ok(!crosses(box, [[-5, 1.1], [5, 1.1]], 0.25));     // along its edge, inside the inset
  assert.ok(crosses(box, [[-1, -1], [1, 1]]));               // wholly inside
  // a lot 40 × 60 m with railings across it (along x): its rows run along them, none on a railing
  const rails: XZ[][] = [[[0, 20], [40, 20]], [[0, 40], [40, 40]]];
  const kept = bays({ areas: [lot('p', rect(0, 0, 40, 60))], roads: [], buildings: [], barriers: rails }).rows.flatMap((r) => r.at);
  assert.ok(kept.length > 40, `${kept.length} bays`);
  // cars nose to and from the railings: along z
  for (const [, , a] of kept) assert.ok(Math.abs(Math.sin(a)) < 0.01, `a bay turned ${a}`);
  for (const [x, z, a] of kept) {
    const b = { c: [x, z] as XZ, ux: Math.sin(a), uz: Math.cos(a), hu: BAY_L / 2, hv: BAY_W / 2 };
    for (const r of rails) assert.ok(!crosses(b, r, 0.25), `a bay at ${x}, ${z} stands on a railing`);
  }
});

test('a car gets to every bay of a lot with no aisle from the road by it', async () => {
  const { reachable } = await import('./streets.ts');
  const road = { id: 'r', from: 'a', to: 'b', kind: 'residential', drivable: true, oneway: false, lanes: 2, width: 6, pts: [[-10, -4], [50, -4]] as XZ[] } as unknown as RoadEdge;
  const ring = rect(0, 0, 40, 31);
  const at = bays({ areas: [lot('p', ring)], roads: [road], buildings: [] }).rows.flatMap((r) => r.at);
  // rows along the road would shut the aisles off from it (45 bays a car could reach): rows across it, aisles to the road
  assert.ok(at.length >= 48, `${at.length} bays`);
  for (const [, , a] of at) assert.ok(Math.abs(Math.sin(a)) > 0.99, `a bay turned ${a}`);
  const boxes = at.map(([x, z, a]) => ({ c: [x, z] as XZ, ux: Math.sin(a), uz: Math.cos(a), hu: BAY_L / 2, hv: BAY_W / 2 }));
  assert.deepEqual(reachable(ring, boxes, [{ pts: road.pts, width: 6 }], [], [])!.filter((x) => !x), []);
  // a bay walled in by a fence round it can't be got to; with no road by the lot there is nothing to tell
  const shut = { c: [20, 15] as XZ, ux: 1, uz: 0, hu: 2.5, hv: 1.25 };
  const fence: XZ[] = [[16, 12], [24, 12], [24, 18], [16, 18], [16, 12]];
  assert.deepEqual(reachable(ring, [shut], [{ pts: road.pts, width: 6 }], [fence], []), [false]);
  assert.equal(reachable(ring, [shut], [], [], []), null);
});

test('no bay of a lot with no aisle stands on a footway across it', () => {
  const path = { id: 'f', from: 'a', to: 'b', kind: 'footway', drivable: false, oneway: false, lanes: 1, width: 2, pts: [[20, -5], [20, 40]] as XZ[] } as unknown as RoadEdge;
  const at = bays({ areas: [lot('p', rect(0, 0, 40, 31))], roads: [path], buildings: [] }).rows.flatMap((r) => r.at);
  assert.ok(at.length > 20, `${at.length} bays`);
  for (const [x, z, a] of at) {
    const b = { c: [x, z] as XZ, ux: Math.sin(a), uz: Math.cos(a), hu: BAY_L / 2, hv: BAY_W / 2 };
    const cs = [[1, 1], [1, -1], [-1, -1], [-1, 1], [0, 0]].map(([i, j]): XZ => [x + b.ux * b.hu * i - b.uz * b.hv * j, z + b.uz * b.hu * i + b.ux * b.hv * j]);
    assert.ok(cs.every((q) => Math.abs(q[0] - 20) > 1) || cs.every((q) => q[0] < 19) || cs.every((q) => q[0] > 21), `a bay at ${x}, ${z} on the footway`);
  }
});

test('a car stands before a garage, towards the street, but not on a footway along it', () => {
  const garage = { id: 'g', kind: 'garage', obb: { cx: 0, cz: 12, angle: Math.PI / 2, len: 6, wid: 4 } }, road = edge('r:0', 'a', 'b', 'residential', [[-50, 0], [50, 0]]);
  const at = garageFronts([garage], graph([road]), () => true);
  assert.deepEqual(at.map((r) => r.at[0].slice(0, 2).map((v) => v + 0)), [[0, 5.8]]);
  const walk = (z: number) => edge('f:0', 'c', 'd', 'footway', [[-50, z], [50, z]], { drivable: false, width: 2 });
  assert.equal(garageFronts([garage], graph([road, walk(4)]), () => true).length, 0);
  assert.equal(garageFronts([garage], graph([road, walk(20)]), () => true).length, 1);
  assert.equal(garageFronts([garage], graph([road]), () => false).length, 0);
});
