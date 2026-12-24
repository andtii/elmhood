// The real roads between the towns' graphs (town/links.gen.json), with the cars they really have (town/traffic.json): they drive both ways.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fillOf } from './fill.ts';
import { buildGraph, len2, type Graph, type RoadsJson } from './graph.ts';
import { afterStep, beforeStep, idFirst, idLast, linkNode, withLinks, type Join, type LinkFile } from './links.ts';
import { pointOn } from './motion.ts';
import { sharesOf, type TrafficFile } from './share.ts';
import { Traffic, type Spot } from './sim.ts';

const read = <T>(f: string) => JSON.parse(readFileSync(new URL(`../../../town/${f}`, import.meta.url), 'utf8')) as T;
const links = read<LinkFile>('links.gen.json'), shares = read<TrafficFile>('traffic.json'), graphs = new Map<string, Graph>();
const graph = (key: string) => graphs.get(key) ?? graphs.set(key, buildGraph(withLinks(read<RoadsJson>(key ? `areas/${key}/roads.gen.json` : 'roads.gen.json'), key, links))).get(key)!;
const traffic = (key: string, seed: number) => new Traffic(graph(key), seed, sharesOf(shares, key));

test('by every hand-over, and 400 m from it, cars come both ways, neither way hardly any', () => {
  for (const l of links.links) {
    for (const off of [30, 400]) {
      const a = traffic(l.a, 5), b = traffic(l.b, 6), me: Spot[] = [{ id: 1, x: l.x + off, z: l.z, vx: 0, vz: 0, rides: true }];
      a.ids(idFirst(0), idLast(0)); b.ids(idFirst(1), idLast(1));
      a.fixedBusy = 1; b.fixedBusy = 1;
      const joins: Join[] = [{ a, b, na: linkNode(a.g, l.x, l.z), nb: linkNode(b.g, l.x, l.z) }];
      let there = 0, back = 0;
      for (let i = 0; i < 25 * 60 * 15; i++) {
        const now = 1.8e12 + (i * 1000) / 15;
        beforeStep(joins);
        a.step(now, me); b.step(now, me);
        there += a.handed.filter((h) => h.node === joins[0].na).length;
        back += b.handed.filter((h) => h.node === joins[0].nb).length;
        afterStep(joins, now);
      }
      assert.ok(Math.min(there, back) >= 5 && Math.min(there, back) > Math.max(there, back) / 8, `${l.a || 'almhult'}-${l.b}, ${off} m from it: ${there} there and ${back} back`);
    }
  }
});

test('all along a road out in the country cars come both ways, as many near its ends as at its middle', () => {
  // Ljungbyvägen north of Älmhult and riksväg 120 west of Häradsbäck: one lane each way, 6 and 10 km long
  for (const key of ['', 'haradsback']) {
    const g = graph(key), P = g.paths, way = fillOf(g, []).way;
    let lane = -1;
    for (let i = 0; i < P.length; i++) if (!P[i].conn && (lane < 0 || P[i].len > P[lane].len)) lane = i;
    assert.ok(P[lane].len > 5000);
    for (const part of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const tr = traffic(key, 3), at = { x: 0, z: 0 }, ways = [0, 0], by = new Set<number>();
      pointOn(g, lane, P[lane].len * part, at);
      const me: Spot[] = [{ id: 1, x: at.x, z: at.z, vx: 0, vz: 0, rides: true }];
      tr.fixedBusy = 1;
      for (let i = 0; i < 25 * 60 * 15; i++) {
        tr.step(1.8e12 + (i * 1000) / 15, me);
        for (const c of tr.cars.values()) if (len2(c.x - at.x, c.z - at.z) < 25 && !by.has(c.id)) { by.add(c.id); ways[way[c.cur.lane]]++; }
      }
      assert.ok(Math.min(...ways) >= 8 && Math.max(...ways) < 120, `${key || 'almhult'}, ${part * 100} % along: ${ways.join(' and ')} in 25 minutes`);
    }
  }
});

test('a lane counts once, a long one a part in every tile it runs through', () => {
  for (const key of ['', 'haradsback']) {
    const g = graph(key), fill = fillOf(g, []), len = new Map<number, number>();
    for (const list of fill.pieces.values()) for (const p of list) len.set(p.lane, (len.get(p.lane) ?? 0) + p.to - p.from);
    g.paths.forEach((p, i) => { if (!p.conn) assert.ok(Math.abs((len.get(i) ?? 0) - p.len) < 1e-6, `lane ${i}`); });
  }
});
