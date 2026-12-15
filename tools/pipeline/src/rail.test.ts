// What makes a stop, and which way a portal leads (rail.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRailNet, numberedPlatforms, type RailEdge } from './rail.ts';
import type { OsmData, XZ } from './osm.ts';

const sq = (x: number, z: number): XZ[] => [[x - 2, z - 60], [x + 2, z - 60], [x + 2, z + 60], [x - 2, z + 60]];
const track = (x: number) => ({ id: `t${x}`, way: 'w', from: 'a', to: 'b', kind: 'main', electrified: true, len: 200, pts: [[x, 140, -100], [x, 140, 100]] }) as unknown as RailEdge;
const edges = [track(-3.5), track(13.5)];

test('platforms with OSM refs make stops as they always did, and only they', () => {
  const all = [{ outer: sq(10, 0), tags: { railway: 'platform', ref: '2' } }, { outer: sq(0, 0), tags: { railway: 'platform', ref: '1' } }, { outer: sq(30, 0), tags: { railway: 'platform' } }];
  assert.deepEqual(numberedPlatforms(all, edges).map((p) => p.ref), ['1', '2']);
});

test('a station where no platform has a ref numbers those along a track 1, 2 … from the east', () => {
  const all = [{ outer: sq(0, 0), tags: { railway: 'platform' } }, { outer: sq(10, 0), tags: { railway: 'platform' } }, { outer: sq(300, 0), tags: { railway: 'platform' } }];
  const at = [{ name: 'Diö', p: [5, 0] as XZ }];
  assert.deepEqual(numberedPlatforms(all, edges, at).map((p) => [p.ref, p.pl.outer[0]![0], p.station]), [['1', 8, 'Diö'], ['2', -2, 'Diö']]);
  assert.deepEqual(numberedPlatforms(all, edges, [{ name: 'Osby', p: [9000, 0] }]), [], 'near no station: OSM refs only');
  assert.deepEqual(numberedPlatforms(all, edges).map((p) => p.ref), ['1', '2'], 'no station known at all: they are one');
});

test('platforms that lie apart along a slanting line are numbered across it, not by how far east they reach (Diö)', () => {
  // the line runs north-east; the western platform lies 30 m farther on, so its middle is the more easterly
  const u: XZ = [Math.SQRT1_2, -Math.SQRT1_2], r: XZ = [Math.SQRT1_2, Math.SQRT1_2];
  const p = (a: number, b: number): XZ => [a * u[0] + b * r[0], a * u[1] + b * r[1]];
  const slab = (a: number, b: number): XZ[] => [p(a - 60, b - 2), p(a + 60, b - 2), p(a + 60, b + 2), p(a - 60, b + 2)];
  const line = (b: number) => ({ ...track(0), id: `s${b}`, pts: [p(-150, b), p(150, b)].map(([x, z]) => [x, 140, z]) }) as unknown as RailEdge;
  const east = { outer: slab(0, 10), tags: { railway: 'platform' } }, west = { outer: slab(30, -2), tags: { railway: 'platform' } };
  const got = numberedPlatforms([west, east], [line(1), line(7)], [{ name: 'Diö', p: [0, 0] }]);
  assert.deepEqual(got.map((g) => [g.ref, g.pl === east ? 'east' : 'west']), [['1', 'east'], ['2', 'west']]);
});

test('on one graph with several stations each numbers its own platforms', () => {
  const far = 9000, t2 = [track(-3.5), track(13.5), track(far - 3.5), track(far + 13.5)];
  const all = [
    { outer: sq(0, 0), tags: { railway: 'platform', ref: '1' } }, { outer: sq(10, 0), tags: { railway: 'platform', ref: '2' } },
    { outer: sq(far, 0), tags: { railway: 'platform' } }, { outer: sq(far + 10, 0), tags: { railway: 'platform' } },
  ];
  const at = [{ name: 'Älmhult', p: [0, 0] as XZ }, { name: 'Killeberg', p: [far, 0] as XZ }];
  assert.deepEqual(numberedPlatforms(all, t2, at).map((p) => [p.station, p.ref]), [['Killeberg', '1'], ['Killeberg', '2'], ['Älmhult', '1'], ['Älmhult', '2']]);
});

test('the towns\' committed tracks: Diö stops on two numbered platforms, and each portal leads the way it lies', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { TOWN } = await import('./paths.ts');
  const region = JSON.parse(readFileSync(join(TOWN, 'region.json'), 'utf8')) as { towns: { name: string; z: number }[] };
  for (const [key, name] of [['dio', 'Diö'], ['liatorp', 'Liatorp']]) {
    const r = JSON.parse(readFileSync(join(TOWN, 'areas', key!, 'rail.gen.json'), 'utf8'));
    const cz = region.towns.find((t) => t.name === name)!.z;
    for (const p of r.portals) {
      const n = r.nodes.find((x: { id: string }) => x.id === p.node);
      assert.equal(p.side, n.z < cz ? 'N' : 'S', `${key} ${p.node}`);
    }
    assert.ok(r.portals.some((p: { side: string }) => p.side === 'N') && r.portals.some((p: { side: string }) => p.side === 'S'), key);
  }
  const dio = JSON.parse(readFileSync(join(TOWN, 'areas', 'dio', 'rail.gen.json'), 'utf8'));
  assert.deepEqual(dio.stops.map((s: { platform: string; tracks: string[] }) => [s.platform, s.tracks]), [['1', ['1']], ['2', ['2']]]);
});

test('Älmhult\'s committed tracks agree with the rules as they now are (built with centre 0 and its platforms\' refs)', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { TOWN } = await import('./paths.ts');
  const r = JSON.parse(readFileSync(join(TOWN, 'rail.gen.json'), 'utf8'));
  for (const p of r.portals) assert.equal(p.side, r.nodes.find((x: { id: string }) => x.id === p.node).z < 0 ? 'N' : 'S', p.node);
  assert.deepEqual(r.stops.map((s: { platform: string; tracks: string[] }) => [s.platform, s.tracks]), [['1', ['1', '20']], ['2', ['2', '3']]]);
});

/** A straight north-south track at x 0 over flat ground at 100 m, with a numbered platform beside it. */
function station(): OsmData {
  const nodePos = new Map<number, XZ>();
  const nodes: number[] = [];
  for (let k = 0; k <= 40; k++) { nodePos.set(k + 1, [0, -400 + k * 20]); nodes.push(k + 1); }
  return {
    ways: [{ id: 'w1', tags: { railway: 'rail', usage: 'main' }, nodes, pts: nodes.map((n) => nodePos.get(n)!), closed: false }],
    areas: [
      { id: 'w2', tags: { railway: 'platform', ref: '1' }, outer: [[3, -60], [7, -60], [7, 60], [3, 60]], holes: [] },
      { id: 'w3', tags: { railway: 'platform' }, outer: [[-7, 100], [-3, 100], [-3, 160], [-7, 160]], holes: [] },
    ],
    points: [], nodePos,
  };
}

test('the ground is graded round a station with numbered platforms (it threw once platforms became stops, #362)', () => {
  const net = buildRailNet(station(), { source: 'flat', height: () => 100 }, { minX: -200, maxX: 200, minZ: -300, maxZ: 300 });
  assert.equal(net.stops.length, 1);
  const rail = net.top(0, 0);
  // under a numbered platform and under one without a number: the bed (the platform stands on it)
  assert.ok(Math.abs(net.grade(5, 0, 100) - (rail - 0.25)) < 1e-9, `numbered: ${net.grade(5, 0, 100)} vs ${rail - 0.25}`);
  assert.ok(Math.abs(net.grade(-5, 130, 100) - (net.top(0, 130) - 0.25)) < 1e-9, 'without a number');
});

test('a town without a railway (Virestad) has no tracks and its ground stays as it is', () => {
  const osm = { nodePos: new Map(), ways: [], areas: [], points: [] } as unknown as OsmData;
  const net = buildRailNet(osm, { source: 'flat', height: () => 100 }, { minX: -200, maxX: 200, minZ: -300, maxZ: 300 });
  assert.equal(net.edges.length, 0);
  assert.equal(net.stops.length, 0);
  assert.equal(net.grade(0, 0, 100), 100);
  assert.equal(net.distance(0, 0), Infinity);
});

test('a town on the line takes the line\'s heights for its tracks', () => {
  // the line's copy of the same track 3 m higher than the town's own ground would put it
  const line: [number, number, number][][] = [[[0, 103.65, -500], [0, 103.65, 500]]];
  const net = buildRailNet(station(), { source: 'flat', height: () => 100 }, { minX: -200, maxX: 200, minZ: -300, maxZ: 300 }, 0, false, [], line);
  for (const e of net.edges) for (const p of e.pts) assert.equal(p[1], 103.65);
  const own = buildRailNet(station(), { source: 'flat', height: () => 100 }, { minX: -200, maxX: 200, minZ: -300, maxZ: 300 });
  assert.ok(own.edges.every((e) => e.pts.every((p) => Math.abs(p[1] - 100.65) < 1e-9)), 'without the line, its own ground as before');
});

test('... at every point, also between those OpenStreetMap has', () => {
  // the line dips 0.4 m over 100 m where the town's track has no point of its own
  const line: [number, number, number][][] = [[[0, 103.65, -500], [0, 103.65, -60], [0, 103.25, -10], [0, 103.65, 40], [0, 103.65, 500]]];
  const net = buildRailNet(station(), { source: 'flat', height: () => 100 }, { minX: -200, maxX: 200, minZ: -300, maxZ: 300 }, 0, false, [], line);
  const at = (z: number) => (z <= -60 || z >= 40 ? 103.65 : 103.25 + Math.abs(z + 10) * 0.008);
  for (const e of net.edges) for (const p of e.pts) assert.ok(Math.abs(p[1] - at(p[2])) < 0.011, `${p}: ${at(p[2])}`);
});
