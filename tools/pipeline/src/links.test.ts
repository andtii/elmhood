// The roads between the towns' graphs (build-links.ts): the committed town/links.gen.json is what the build gives now,
// and its hand-over is clear of junctions, bridges and the line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLinks } from './build-links.ts';
import { buildGraph, type RoadsJson } from '../../../packages/traffic/src/graph.ts';
import { withLinks, type LinkFile } from '../../../packages/traffic/src/links.ts';

const root = join(import.meta.dirname, '../../..');

test('town/links.gen.json is what build-links.ts makes of the committed files', () => {
  assert.equal(readFileSync(join(root, 'town/links.gen.json'), 'utf8'), buildLinks(root), 'stale: node src/build-links.ts');
});

test('Älmhult-Diö, Älmhult-Killeberg, Killeberg-Osby, Osby-Lönsboda, Älmhult-Loshult on the old road, Loshult-Lönsboda (from the Killeberg link) and Diö-Liatorp (two roads) are linked, every edge at most 200 m', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as { links: { a: string; b: string; length: number }[]; graphs: { key: string; edges: { pts: number[][] }[] }[] };
  assert.deepEqual(f.links.map((l) => `${l.a || 'almhult'}-${l.b}`), ['almhult-dio', 'almhult-killeberg', 'killeberg-osby', 'osby-lonsboda', 'almhult-killeberg', 'killeberg-lonsboda', 'dio-liatorp', 'dio-liatorp']);
  for (const l of f.links) assert.ok(l.length > 1500 && l.length < 12000, `${l.a}-${l.b}: ${l.length} m`);
  // Killeberg has two halves, one towards each neighbour
  assert.deepEqual(f.graphs.map((g) => g.key), ['', 'dio', 'killeberg', 'liatorp', 'lonsboda', 'osby']);
  for (const g of f.graphs) for (const e of g.edges) {
    let l = 0;
    for (let i = 1; i < e.pts.length; i++) l += Math.hypot(e.pts[i]![0]! - e.pts[i - 1]![0]!, e.pts[i]![1]! - e.pts[i - 1]![1]!);
    assert.ok(l <= 200.5, `an edge of ${l} m`);
  }
});

test('Diö and Liatorp, which both held the two roads between them, are cut at the hand-overs: no road in both, no garage, bay or bus path lost', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
  const roads = (k: string) => JSON.parse(readFileSync(join(root, `town/areas/${k}/roads.gen.json`), 'utf8')) as RoadsJson;
  const after = (k: string) => withLinks(roads(k), k, f);
  const near = (a: number[], b: number[], d: number) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < d;
  // what is driven in one is driven in the other only up to the hand-over: no stretch of road in both
  const d = after('dio').edges.filter((e) => e.drivable), l = after('liatorp').edges.filter((e) => e.drivable);
  const mid = (e: { pts: number[][] }) => e.pts[Math.floor(e.pts.length / 2)]!;
  for (const e of d) for (const o of l) if (e.way === o.way && e.way !== '' && !e.id.startsWith('link:')) {
    const both = e.pts.slice(1, -1).some((p) => o.pts.some((q) => near(p, q, 0.05)));
    assert.ok(!both, `${e.id} in Diö and ${o.id} in Liatorp share road (${mid(e)})`);
  }
  for (const k of ['dio', 'liatorp']) {
    const g = f.graphs.find((x) => x.key === k)!;
    assert.ok(g.cut.length > 0, `${k}: nothing cut`);
    const kept = g.edges.flatMap((e) => e.pts);
    const offPts = roads(k).edges.filter((e) => g.cut.includes(e.id)).flatMap((e) => e.pts).filter((p) => !kept.some((q) => near(p, q, 0.05)));
    // the garages (where a driveway joins) are all still there
    const garages = (r: RoadsJson) => { const G = buildGraph(r); return G.nodeX.map((x, i) => (G.nodeGarage[i] ? `${Math.round(x)}_${Math.round(G.nodeZ[i]!)}` : '')).filter(Boolean).sort(); };
    assert.deepEqual(garages(after(k)), garages(roads(k)), `${k}: a garage cut off`);
    // no parking bay by what it lost (bays are the tiles': the cars parked there come and go by its graph)
    for (const t of readdirSync(join(root, 'town/tiles'))) {
      const file = join(root, 'town/tiles', t, 'streets.gen.json');
      if (!existsSync(file)) continue;
      const st = JSON.parse(readFileSync(file, 'utf8')) as { bays?: { at: number[][] }[] };
      for (const bay of st.bays ?? []) for (const a of bay.at) assert.ok(!offPts.some((q) => near(a, q, 30)), `${k}: a bay in ${t} at ${a} by what its graph lost`);
    }
    // none of the town's buses drives on what its graph lost
    const b = JSON.parse(readFileSync(join(root, `town/areas/${k}/buses.json`), 'utf8')) as { shapes: { pts: number[] }[] };
    for (const s of b.shapes) for (let i = 0; i + 1 < s.pts.length; i += 2) {
      const p = [s.pts[i]!, s.pts[i + 1]!];
      assert.ok(!offPts.some((q) => near(p, q, 20)), `${k}'s bus path at ${p} on what its graph lost`);
    }
  }
});
