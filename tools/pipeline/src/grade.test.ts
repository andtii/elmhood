import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeRoads, gradeRuns } from './grade.ts';
import { buildRoadGraph, type RoadEdge, type RoadGraph } from './roads.ts';
import type { Dem } from './dem.ts';
import type { OsmData, Tags, XZ } from './osm.ts';

const road = (id: string, from: string, to: string, pts: XZ[], more: Partial<RoadEdge> = {}): RoadEdge =>
  ({ id, way: id, from, to, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6, pts, ...more });
const graph = (...edges: RoadEdge[]): RoadGraph => ({ nodes: [], edges });
const ground = (height: (x: number, z: number) => number): Dem => ({ source: 'test', height });
const flat = ground(() => 100), noRail = () => NaN;
/** Along x: a street across at x = 0, down to a tunnel from x = 60 to 80, and up again on the far side. */
const line = [road('in', 'a', 'b', [[0, 0], [60, 0]]), road('tunnel', 'b', 'c', [[60, 0], [80, 0]], { tunnel: true, layer: -1 }), road('out', 'c', 'd', [[80, 0], [260, 0]])];
const across = [road('north', 'n', 'a', [[0, -50], [0, 0]]), road('south', 'a', 's', [[0, 0], [0, 50]])];
const steepest = (g: { pts: XZ[]; h: number[] }) => Math.max(...g.h.slice(1).map((h, k) => Math.abs(h - g.h[k]) / Math.hypot(g.pts[k + 1][0] - g.pts[k][0], g.pts[k + 1][1] - g.pts[k][1])));

test('a trench begins outside the carriageway it comes from, and goes down evenly from there', () => {
  const g = gradeRoads(graph(...line, ...across), [], flat, noRail), a = g.get('in')!, runs = gradeRuns(a), down = runs.find((r) => r.h)!;
  // the street is 3 m to each side: on the ground until a little farther out, where the ramp has a point of its own
  assert.ok(down.pts[0][0] >= 3.2 && down.pts[0][0] <= 4.05, `${down.pts[0]}`);
  assert.ok(Math.abs(down.h![0] - 100.06) < 0.011);
  assert.ok(!runs[0].h && runs[0].pts[0][0] === 0);
  assert.ok(Math.abs(a.h.at(-1)! - 94.3) < 0.3 && a.h.every((h, k) => !k || h <= a.h[k - 1]), `${a.h}`);
  assert.ok(steepest(a) < 0.115, `${steepest(a)}`);
  assert.equal(a.h.at(-1), g.get('tunnel')!.h[0], 'no step at the mouth');
  assert.ok(!g.has('north') && !g.has('south'), 'the street itself lies whole');
});

test('with no street near, the ramp is as it was: up at its own slope', () => {
  const out = gradeRoads(graph(...line, ...across), [], flat, noRail).get('out')!;
  assert.ok(steepest(out) < 0.065 && Math.abs(out.h.at(-1)! - 100.06) < 0.011);
});

test('under a track the depth goes by the rail, not by the ground, which is the street there already', () => {
  // the measured ground: a street 5.5 m under the plain with the railway's bank on each side, no bridge in it
  const cutting = ground((_x, z) => (Math.abs(z) < 8 ? 94.5 : 100)), track: XZ[][] = [[[70, -100], [70, 100]]];
  const g = gradeRoads(graph(...line), track, cutting, () => 100.3);
  for (const e of line) for (const h of g.get(e.id)?.h ?? []) assert.ok(Math.abs(h - 94.53) < 0.07, `${e.id}: ${h}`);
  // where the bank is in the ground it goes 5.8 m under the rail
  const dug = gradeRoads(graph(...line), track, flat, () => 100.3).get('tunnel')!;
  for (const h of dug.h) assert.ok(h < 94.6 && h > 94.2, `${h}`);
});

test('a tunnel under a track is one piece, and its ramps are cut into the bank the track lies on', () => {
  // the measured ground is the street itself all the way; the built one has the railway's bank over it, down to the ground 25 m out
  const street = ground(() => 94.5), track: XZ[][] = [[[70, -100], [70, 100]]], bank = (x: number) => 94.5 + 5.5 * Math.max(0, 1 - Math.max(0, Math.abs(x - 70) - 8) / 25);
  const g = gradeRoads(graph(...line), track, street, () => 100.3, bank);
  assert.deepEqual(gradeRuns(g.get('tunnel')!).map((r) => !!r.h), [true]);
  for (const id of ['in', 'out']) {
    const r = g.get(id)!;
    assert.ok(r.pts.some((p, k) => bank(p[0]) - r.h[k]! > 2), `${id}: a trench in the bank`);
    assert.ok(r.h.every((h, k) => h <= bank(r.pts[k]![0]) + 0.07));
  }
});

test('a way through a house is no tunnel: nothing goes down to it', () => {
  const pos: [number, XZ][] = [[1, [0, 0]], [2, [40, 0]], [3, [55, 0]]], ways = [[1, 2, {}], [2, 3, { tunnel: 'building_passage' }]] as [number, number, Tags][];
  const osm = { nodePos: new Map(pos), points: [], areas: [], ways: ways.map(([a, b, tags], i) => ({ id: `w${i}`, tags: { highway: 'footway', ...tags }, nodes: [a, b], pts: [pos[a - 1][1], pos[b - 1][1]] })) } as unknown as OsmData;
  const g = buildRoadGraph(osm);
  assert.ok(g.edges.length === 2 && g.edges.every((e) => !e.tunnel));
  assert.equal(gradeRoads(g, [], flat, noRail).size, 0);
});

test('a ramp that touches the ground on its way is still one ramp', () => {
  const hollow = ground((x) => (Math.abs(x - 30) < 4 ? 95 : 100)), g = gradeRoads(graph(...line, ...across), [], hollow, noRail);
  assert.deepEqual(gradeRuns(g.get('in')!).map((r) => !!r.h), [false, true], 'the street, then the ramp all the way');
});
