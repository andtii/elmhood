import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLit, pathGraph, routeLoop } from './lit.ts';
import { TOWN } from './paths.ts';

// a square of paths 100 m on a side with a diagonal, nodes 1..4 (lon = x, lat = z for the test)
const toWorld = (lon: number, lat: number) => [lon, lat] as [number, number];
const way = (id: number, nodes: number[], pts: [number, number][], highway = 'path') =>
  ({ type: 'way', id, tags: { highway }, nodes, geometry: pts.map(([x, z]) => ({ lon: x, lat: z })) });
const raw = { elements: [
  way(1, [1, 2], [[0, 0], [100, 0]]),
  way(2, [2, 3], [[100, 0], [100, 100]]),
  way(3, [3, 4], [[100, 100], [0, 100]]),
  way(4, [4, 1], [[0, 100], [0, 0]]),
  way(5, [1, 3], [[0, 0], [100, 100]]),
  way(6, [7, 8], [[0, 0], [100, 100]], 'primary'),           // a road: not a path
] };

test('a track goes round the paths through its points, never the short cut it is not given', () => {
  const g = pathGraph(raw, toWorld);
  assert.equal(g.adj.has(7), false);
  const loop = routeLoop(g, [[2, -3], [98, 2], [101, 99], [3, 97]]);
  assert.deepEqual(loop, [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
  // through two opposite corners it takes the diagonal both ways
  assert.deepEqual(routeLoop(g, [[0, 0], [100, 100]]), [[0, 0], [100, 100], [0, 0]]);
});

test('a point with no path near it is an error, not a wild guess', () => {
  assert.throws(() => routeLoop(pathGraph(raw, toWorld), [[0, 0], [400, 400]]), /no path within 60 m/);
});

test('lengths and points to a decimetre', () => {
  const [t] = buildLit(pathGraph(raw, toWorld), [{ id: 't', name: 'T', via: [[0, 0], [100, 0], [100, 100], [0, 100]] }]);
  assert.equal(t.len, 400);
  assert.equal(t.pts.length, 10);
});

test('the committed Klöxhultsrundan is a closed 2.4 km loop round OK Älme', () => {
  const f = JSON.parse(readFileSync(join(TOWN, 'elljus.gen.json'), 'utf8'));
  const t = f.tracks.find((q: { id: string }) => q.id === 'klöxhultsrundan');
  assert.ok(t.len > 2200 && t.len < 2700, `${t.len} m`);
  const n = t.pts.length;
  assert.ok(Math.hypot(t.pts[0] - t.pts[n - 2], t.pts[1] - t.pts[n - 1]) < 1);
  assert.ok(Math.hypot(t.pts[0] + 1724, t.pts[1] - 1091) < 60);           // starts at the clubhouse
});

test('Skånerundan is the lit track and the loop south to the boundary stone, about 4.4 km', () => {
  const trails = JSON.parse(readFileSync(join(TOWN, 'trails.gen.json'), 'utf8')).trails as { name: string; kind: string; len: number; lines: number[][] }[];
  const t = trails.find((q) => q.name === 'Skånerundan')!;
  assert.equal(t.kind, 'led');
  assert.ok(t.len > 4100 && t.len < 4700, `${t.len} m`);
  assert.equal(t.lines.length, 1);
  const z = t.lines[0]!.filter((_, i) => i % 2 === 1);
  assert.ok(Math.max(...z) > 2200 && Math.min(...z) < 700);              // the south loop, and all of the north one
});
