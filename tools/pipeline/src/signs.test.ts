import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StreetGround } from '@elmhood/protocol';
import { signs, type SignInput } from './signs.ts';
import { TURNING_CIRCLES } from './area-fixes.ts';
import { holds } from './streets.ts';
import type { OsmWay, XZ } from './osm.ts';
import type { RoadEdge, RoadGraph } from './roads.ts';

const edge = (id: string, from: string, to: string, kind: string, pts: XZ[], more: Partial<RoadEdge> = {}): RoadEdge =>
  ({ id, way: id.split(':')[0], from, to, kind, drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts, ...more });
const graph = (edges: RoadEdge[]): RoadGraph => {
  const at = new Map<string, XZ>();
  for (const e of edges) { at.set(e.from, e.pts[0]); at.set(e.to, e.pts[e.pts.length - 1]); }
  return { edges, nodes: [...at].map(([id, [x, z]]) => ({ id, x, z, deg: 0 })) };
};
const way = (id: string, tags: Record<string, string>): OsmWay => ({ id, tags, nodes: [], pts: [], closed: false });
const build = (edges: RoadEdge[], more: Partial<SignInput> = {}) => {
  const roads = graph(edges);
  const ground = new StreetGround({ bands: edges.filter((e) => e.drivable).map((e) => ({ pts: e.pts, width: e.width, street: e.name ?? e.way })), crossings: [], buildings: [] });
  return { ground, list: signs({ roads, ways: [], points: [], holds: holds(roads, [], []), lots: [], ground, standing: [], ...more }) };
};
// Storgatan running east; Ågatan coming up to it from the south (+z)
const TEE = [
  edge('m:0', 'w', 'x', 'tertiary', [[-60, 0], [0, 0]], { name: 'Storgatan' }), edge('m:1', 'x', 'e', 'tertiary', [[0, 0], [60, 0]], { name: 'Storgatan' }),
  edge('s:0', 'x', 's', 'residential', [[0, 0], [0, 60]], { name: 'Ågatan', maxspeed: 30 }),
];

test('the side street has its give-way sign on the right, facing who comes', () => {
  const { list, ground } = build(TEE);
  const y = list.find((s) => 's' in s && s.s[0] === 'yield')!;
  assert.ok('a' in y && Math.abs(y.a) < 1e-9);       // read by those heading north: faces south (+z)
  assert.ok(y.p[0] > 3.25 && y.p[0] < 6, `${y.p}`);  // on their right: the east side
  assert.ok(ground.ok(...y.p));
});

test('both streets\' names hang on a corner, each plate along its street', () => {
  const corner = build(TEE).list.filter((s) => 'names' in s);
  assert.equal(corner.length, 1);
  const c = corner[0] as { p: XZ; names: { n: string; a: number }[] };
  const of = (n: string) => c.names.find((x) => x.n === n)!.a;
  assert.ok(Math.abs(Math.sin(of('Storgatan'))) < 0.01);  // faces north or south
  assert.ok(Math.abs(Math.cos(of('Ågatan'))) < 0.01);     // faces east or west
});

test('a speed limit is signed where it changes, only if OSM has it', () => {
  const speed = (l: ReturnType<typeof build>['list']) => l.filter((s) => 's' in s && s.s.includes('speed30'));
  assert.equal(speed(build(TEE).list).length, 0);
  const [s, ...rest] = speed(build(TEE, { ways: [way('s', { highway: 'residential', maxspeed: '30' })] }).list);
  assert.equal(rest.length, 0);
  assert.ok(s.p[0] < -3.25 && s.p[1] > 3);               // on the right of those who turn in (heading south): the west side
});

test('a one-way street says so at its mouth, and no entry at its end', () => {
  const one = [TEE[0], TEE[1], { ...TEE[2], oneway: true }, edge('n:0', 's', 'q', 'residential', [[0, 60], [60, 60]], { name: 'Ängsgatan' })];
  const list = build(one).list.flatMap((s) => ('s' in s ? [[s.s[0], s.p[1]] as const] : []));
  assert.ok(list.some(([k, z]) => k === 'oneway' && z < 30));
  assert.ok(list.some(([k, z]) => k === 'noentry' && z > 30));
});

test('no sign stands in a road or on top of another', () => {
  const { list, ground } = build(TEE, { standing: [[4.25, 4.5]] });
  for (const s of list) assert.ok(ground.ok(...s.p, { crossingOk: true }), `${s.p}`);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) assert.ok(Math.hypot(list[i].p[0] - list[j].p[0], list[i].p[1] - list[j].p[1]) >= 0.8);
});

test('a foot path\'s sign stands where the path leaves the street, or the turning circle at its end', () => {
  const at = (x: number, z: number) => {
    const { list } = build([edge('s:0', 'n', 'x', 'residential', [[x, z - 80], [x, z]]), edge('p:0', 'x', 's', 'path', [[x, z], [x, z + 60]], { drivable: false, width: 1.5 })],
      { ways: [way('p', { highway: 'cycleway' })] });
    const s = list.find((q) => 's' in q && q.s[0] === 'shared');
    return s && s.p[1] - z;
  };
  assert.ok(Math.abs(at(5000, 5000)! - 5.85) < 0.5);
  const ring = TURNING_CIRCLES[0].ring, x = -1548.5, z = 1221.4;   // Hökstigen's end
  assert.ok(at(x, z)! > Math.max(...ring.map((p) => p[1])) - z);
});
