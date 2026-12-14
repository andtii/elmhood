// OpenStreetMap out of a downloaded extract (osm-extract.ts, osm-pbf.ts): on a small PBF file written here, and that
// nothing in the pipeline asks a map server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { Extract, cutPbf, relationKept, type Degrees } from './osm-extract.ts';
import { loadOsm } from './osm.ts';

// ---------- a PBF file, written ----------

const num = (v: number): number[] => { const o: number[] = []; while (v > 127) { o.push((v % 128) + 128); v = Math.floor(v / 128); } o.push(v); return o; };
const zig = (v: number) => num(v < 0 ? -2 * v - 1 : 2 * v);
const field = (n: number, b: ArrayLike<number>) => [...num(n * 8 + 2), ...num(b.length), ...Array.from(b)], value = (n: number, v: number) => [...num(n * 8), ...num(v)];
const steps = (l: number[]) => l.flatMap((v, i) => zig(v - (i ? l[i - 1]! : 0))), utf = (s: string) => new TextEncoder().encode(s);
type T = Record<string, string>;
type N = [number, number, number, T?]; type W = [number, number[], T?]; type R = [number, [0 | 1 | 2, number, string][], T?];

function pbf(nodes: N[], ways: W[], rels: R[]): string {
  const blob = (type: string, raw: number[], packed: boolean) => {
    const b = packed ? [...value(2, raw.length), ...field(3, deflateSync(new Uint8Array(raw)))] : field(1, raw), head = [...field(1, utf(type)), ...value(3, b.length)];
    return [0, 0, head.length >> 8, head.length & 255, ...head, ...b];
  };
  const data = (group: (str: (s: string) => number) => number[], packed = true) => {
    const strings = [''], str = (s: string) => { let i = strings.indexOf(s); if (i < 0) i = strings.push(s) - 1; return i; }, g = group(str);
    return blob('OSMData', [...field(1, strings.flatMap((s) => field(1, utf(s)))), ...field(2, g)], packed);
  };
  const tags = (t: T | undefined, str: (s: string) => number) => (t ? [...field(2, Object.keys(t).flatMap((k) => num(str(k)))), ...field(3, Object.values(t).flatMap((v) => num(str(v))))] : []);
  const file = [
    ...blob('OSMHeader', [...field(4, utf('OsmSchema-V0.6')), ...value(32, Date.UTC(2026, 11, 14) / 1000)], true),
    // (degrees in steps of 1e-7; the kv list: key, value, ..., 0 after each node)
    ...data((str) => field(2, [...field(1, steps(nodes.map((n) => n[0]))), ...field(8, steps(nodes.map((n) => Math.round(n[2] * 1e7)))), ...field(9, steps(nodes.map((n) => Math.round(n[1] * 1e7)))),
      ...field(10, nodes.flatMap((n) => [...Object.entries(n[3] ?? {}).flatMap(([k, v]) => [...num(str(k)), ...num(str(v))]), 0]))])),
    ...data((str) => ways.flatMap(([id, ns, t]) => field(3, [...value(1, id), ...tags(t, str), ...field(8, steps(ns))])), false),
    ...data((str) => rels.flatMap(([id, ms, t]) => field(4, [...value(1, id), ...tags(t, str), ...field(8, ms.flatMap((m) => num(str(m[2])))), ...field(9, steps(ms.map((m) => m[1]))), ...field(10, ms.map((m) => m[0]))]))),
  ];
  const f = join(mkdtempSync(join(tmpdir(), 'elmhood-pbf-')), 'small.osm.pbf');
  writeFileSync(f, new Uint8Array(file));
  return f;
}

// a box of 0.1 degrees. A lake whose shore is two ways, one of them wholly outside the box; a road that crosses a corner of
// the small box below with no node in it; numbers as large as today's
const BIG = 12_345_678_901;
const FILE = pbf([
  [1, 14.0, 56.5, { place: 'hamlet', name: 'Älmås' }], [2, 14.01, 56.5], [3, 14.01, 56.51], [4, 14.3, 56.51], [5, 14.3, 56.5],
  [6, 14.02, 56.52], [7, 14.04, 56.54], [8, 15, 57, { amenity: 'bench' }], [BIG, 14.05, 56.55, { highway: 'crossing' }],
], [
  [10, [2, 3, 4]], [11, [4, 5, 2]], [12, [6, 7, BIG], { highway: 'tertiary', name: 'Byvägen' }], [13, [4, 5], { highway: 'track' }],
], [
  [20, [[1, 10, 'outer'], [1, 11, 'outer']], { type: 'multipolygon', natural: 'water', name: 'Sjön' }],
  [21, [[1, 12, '']], { type: 'route', route: 'bus', ref: '562' }], [22, [[1, 12, ''], [0, 1, 'start']], { type: 'route', route: 'hiking', name: 'Leden' }],
]);
const BOX: Degrees = [13.95, 56.45, 14.06, 56.56];

test('a box is cut out of a file: the things in it whole, with their parts outside, and nothing else', () => {
  const c = cutPbf(FILE, BOX);
  assert.equal(c.stamp, '2026-12-14T00:00:00Z');
  assert.deepEqual(c.nodes.map((n) => n.id), [1, 2, 3, 4, 5, 6, 7, BIG]);
  assert.deepEqual(c.nodes[0], { type: 'node', id: 1, lon: 14, lat: 56.5, tags: { place: 'hamlet', name: 'Älmås' } });
  assert.deepEqual(c.ways.map((w) => [w.id, w.nodes]), [[10, [2, 3, 4]], [11, [4, 5, 2]], [12, [6, 7, BIG]]]);
  assert.deepEqual(c.relations.map((r) => r.id), [20, 22]);
  assert.deepEqual(c.relations[1]!.members, [{ ref: 12, role: '', type: 'way' }, { ref: 1, role: 'start', type: 'node' }]);
});

test('what is asked for comes as the readers know it: with all it is made of, with its line, or as a box', () => {
  const x = new Extract(cutPbf(FILE, BOX)), ids = (s: string) => JSON.parse(s).elements.map((e: { id: number }) => e.id);
  const lake = x.pick(BOX, (type, t) => type !== 'node' && t.natural === 'water');
  assert.deepEqual(ids(lake), [2, 3, 4, 5, 10, 11, 20]);
  assert.equal(JSON.parse(lake).osm3s.timestamp_osm_base, '2026-12-14T00:00:00Z');
  // the lake's two shores are one ring for whoever reads the file
  const f = join(mkdtempSync(join(tmpdir(), 'elmhood-osm-')), 'osm.json');
  writeFileSync(f, lake);
  assert.deepEqual(loadOsm((lon, lat) => [lon, lat], f).areas.map((a) => [a.id, a.outer.length]), [['r20', 4]]);
  // a road through a box without a node in it is in it; one past it isn't
  const road = (b: Degrees) => ids(x.pick(b, (type) => type === 'way', 'geom'));
  assert.deepEqual(road([14.025, 56.525, 14.035, 56.535]), [12]);
  assert.deepEqual(road([14.035, 56.525, 14.039, 56.53]), []);
  const [geom] = JSON.parse(x.pick(null, (_, t) => t.name === 'Leden', 'geom')).elements;
  assert.deepEqual(geom.members[0].geometry[0], { lat: 56.52, lon: 14.02 });
  const [box] = JSON.parse(x.pick(null, (_, t) => t.name === 'Sjön', 'bounds')).elements;
  assert.deepEqual(box.bounds, { minlat: 56.5, minlon: 14.01, maxlat: 56.51, maxlon: 14.3 });
});

test('borders of counties and the routes of roads and buses are left out: they reach over half the country', () => {
  assert.ok(relationKept({ type: 'boundary', boundary: 'administrative', admin_level: '7' }) && relationKept({ type: 'route', route: 'foot' }) && relationKept({ type: 'boundary', boundary: 'protected_area', leisure: 'nature_reserve' }) && relationKept({ type: 'multipolygon', landuse: 'forest' }));
  for (const t of [undefined, { type: 'boundary', boundary: 'administrative', admin_level: '4' }, { type: 'route', route: 'road' }, { type: 'restriction' }]) assert.ok(!relationKept(t));
});

test('nothing in the pipeline asks a map server', () => {
  for (const f of readdirSync(import.meta.dirname).filter((n) => n.endsWith('.ts') && n !== 'osm-extract.test.ts')) assert.doesNotMatch(readFileSync(join(import.meta.dirname, f), 'utf8'), /api\/interpreter|overpass-api|overpass\.kumi/i, f);
});
