// The share of cars a town's bigger roads have (town/traffic.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildGraph, len2, type RoadsJson } from './graph.ts';
import { COUNTRY, RANKS, sharesOf, type TrafficFile } from './share.ts';
import { Traffic, type Spot } from './sim.ts';

const root = new URL('../../../town/', import.meta.url), read = <T>(f: string) => JSON.parse(readFileSync(new URL(f, root), 'utf8')) as T;
const file = read<TrafficFile>('traffic.json');

test('each line is a class of road the town has, once, with a share and where that is from', () => {
  assert.equal(new Set(file.roads.map((r) => `${r.town} ${r.kind}`)).size, file.roads.length);
  for (const r of file.roads) {
    const roads = read<RoadsJson>(r.town ? `areas/${r.town}/roads.gen.json` : 'roads.gen.json');
    assert.ok(roads.edges.some((e) => e.drivable && e.kind === r.kind && (!r.country || e.pts.some((p) => len2(p[0], p[1]) > COUNTRY))), `${r.town} has no ${r.kind}`);
    assert.ok(r.share > 0 && r.share <= 1 && r.source.length > 10 && r.road, `${r.town} ${r.kind}`);
    const shares = sharesOf(file, r.town), rank = r.rank, g = buildGraph({ ...roads, edges: roads.edges.filter((e) => e.kind === r.kind) });
    assert.ok(g.paths.length > 0 && g.paths.every((p) => p.rank === rank), `${r.town}: ${r.kind} isn't class ${rank}`);
    assert.equal(shares[rank + RANKS], r.share);
    assert.equal(shares[rank], r.country ? 1 : r.share);
  }
  // in Älmhult itself every road has all of its own
  assert.ok(sharesOf(file, '').slice(0, RANKS).every((s) => s === 1));
});

test('bigger roads get their share of the cars, side streets all of theirs', () => {
  const roads = read<RoadsJson>('areas/haradsback/roads.gen.json'), g = buildGraph(roads), all: number[] = [], some = Array.from({ length: 2 * RANKS }, (_, i) => (i % RANKS >= 3 ? 0.25 : 1));
  const cars = (shares: number[], big: boolean) => {
    const tr = new Traffic(g, 3, shares), me: Spot[] = [{ id: 1, x: 19495, z: 2465, vx: 0, vz: 0, rides: true }];
    tr.fixedBusy = 1;
    let n = 0;
    for (let i = 0; i < 15 * 600; i++) { tr.step(1.8e12 + (i * 1000) / 15, me); if (i % 150 === 0 && i > 1500) for (const c of tr.cars.values()) if (g.paths[c.cur.lane].rank >= 3 === big) n++; }
    return n;
  };
  assert.ok(cars(some, true) < 0.6 * cars(all, true), `${cars(some, true)} of ${cars(all, true)} on the bigger roads`);
  assert.ok(cars(some, false) > 0.6 * cars(all, false), `${cars(some, false)} of ${cars(all, false)} on the others`);
});
