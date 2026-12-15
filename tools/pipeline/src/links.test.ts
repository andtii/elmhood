// The roads between the towns' graphs (build-links.ts): the committed town/links.gen.json is what the build gives now,
// and its hand-over is clear of junctions, bridges and the line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLinks, LINKS, OUT, pastBorder, SHARED } from './build-links.ts';
import { MERGE, PIECE, joinOn, offLine, sideEdges, twinEnds, type XZ } from './links.ts';
import { BEYOND, loadBorder } from './border.ts';
import { outsideBy } from '../../../packages/protocol/src/kommun.ts';
import { buildGraph, type RoadsJson } from '../../../packages/traffic/src/graph.ts';
import { withLinks, type LinkFile } from '../../../packages/traffic/src/links.ts';

const root = join(import.meta.dirname, '../../..');

test('town/links.gen.json is what build-links.ts makes of the committed files', () => {
  assert.equal(readFileSync(join(root, 'town/links.gen.json'), 'utf8'), buildLinks(root), 'stale: node src/build-links.ts');
});

test('Älmhult-Diö, Liatorp-Eneryda, Liatorp-Virestad, Häradsbäck-Älmhult, Delary-Hallaryd, Delary-Göteryd, Älmhult-Pjätteryd, Diö-Liatorp (two roads) and Älmhult-Delary are linked, every edge at most 200 m', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as { links: { a: string; b: string; node: string; length: number }[]; graphs: { key: string; edges: { pts: number[][] }[] }[] };
  // Älmhult's graph is '' at either end of a link: its hand-over is named after the town all the same
  for (const name of ['link:haradsback-almhult', 'link:delary-hallaryd', 'link:delary-goteryd', 'link:almhult-pjatteryd', 'link:almhult-delary']) assert.ok(f.links.some((l) => l.node === name), f.links.map((l) => l.node).join(', '));
  assert.deepEqual(f.links.map((l) => `${l.a || 'almhult'}-${l.b || 'almhult'}`), ['almhult-dio', 'liatorp-eneryda', 'liatorp-virestad', 'haradsback-almhult', 'delary-hallaryd', 'delary-goteryd', 'almhult-pjatteryd', 'dio-liatorp', 'dio-liatorp', 'almhult-delary']);
  // the road between the graphs: Delary's holds nearly all of the way to Hallaryd, 251 m are left between them, and
  // Göteryd's nearly all of the way to Delary, 310 m
  for (const l of f.links) assert.ok(l.length > 200 && l.length < 12000, `${l.a}-${l.b}: ${l.length} m`);
  for (const n of ['link:delary-hallaryd', 'link:delary-goteryd']) assert.ok(f.links.find((l) => l.node === n)!.length < 400, n);
  assert.deepEqual(f.graphs.map((g) => g.key), ['', 'delary', 'dio', 'eneryda', 'goteryd', 'hallaryd', 'haradsback', 'liatorp', 'pjatteryd', 'virestad']);
  for (const g of f.graphs) for (const e of g.edges) {
    let l = 0;
    for (let i = 1; i < e.pts.length; i++) l += Math.hypot(e.pts[i]![0]! - e.pts[i - 1]![0]!, e.pts[i]![1]! - e.pts[i - 1]![1]!);
    assert.ok(l <= 200.5, `an edge of ${l} m`);
  }
});

test('two roads go on out of the kommun from Älmhult and one each from Häradsbäck and Hallaryd, and end past its border where nobody sees cars come and go', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile, k = loadBorder(root);
  assert.deepEqual(OUT.map((O) => O.key || 'almhult'), ['almhult', 'almhult', 'haradsback', 'hallaryd']);
  for (const O of OUT) {
    const g = withLinks(JSON.parse(readFileSync(join(root, O.key ? `town/areas/${O.key}/roads.gen.json` : 'town/roads.gen.json'), 'utf8')) as RoadsJson, O.key, f);
    const end = g.nodes.find((n) => n.id === `out:${O.key || 'almhult'}-${O.end}`)!, at = g.edges.filter((e) => e.from === end.id || e.to === end.id);
    assert.equal(at.length, 1, 'a dead end');
    assert.ok(!('control' in end), 'no hand-over');
    const d = outsideBy(k, end.x, end.z);
    assert.ok(d > BEYOND.roads - 5 && d < BEYOND.roads + 1, `${O.end} ends ${d} m out`);
    // one drives there from the town and back
    const way = new Map<string, number>([[end.id, 0]]), todo = [end.id];
    while (todo.length) { const n = todo.pop()!; for (const e of g.edges) { const o = e.from === n ? e.to : e.to === n ? e.from : null; if (o && !way.has(o)) { way.set(o, 1); todo.push(o); } } }
    assert.ok(way.size > g.nodes.length / 2, `${O.end}: ${way.size} of ${g.nodes.length} nodes reached`);
  }
  // Göteryd needs none: its graph holds Nya Älmhultsvägen whole, out past the border towards Traryd
  const gt = JSON.parse(readFileSync(join(root, 'town/areas/goteryd/roads.gen.json'), 'utf8')) as RoadsJson;
  const west = gt.nodes.find((n) => n.id === 'n308762124')!;
  assert.ok(outsideBy(k, west.x, west.z) > BEYOND.roads, `Göteryd's road west ends ${outsideBy(k, west.x, west.z)} m out`);
});

test('Diö and Liatorp, and Älmhult and Delary, which both held the roads between them, are cut at the hand-overs: no road in both, no garage, bay or bus path lost', () => {
  assert.deepEqual(SHARED.map((S) => `${S.a || 'almhult'}-${S.b}`), ['dio-liatorp', 'almhult-delary']);
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
  const dir = (k: string) => (k ? `town/areas/${k}/` : 'town/');
  const roads = (k: string) => JSON.parse(readFileSync(join(root, `${dir(k)}roads.gen.json`), 'utf8')) as RoadsJson;
  const after = (k: string) => withLinks(roads(k), k, f);
  const near = (a: number[], b: number[], d: number) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < d;
  for (const S of SHARED) {
    // what is driven in one is driven in the other only up to the hand-over: no stretch of road in both
    const d = after(S.a).edges.filter((e) => e.drivable), l = after(S.b).edges.filter((e) => e.drivable);
    const mid = (e: { pts: number[][] }) => e.pts[Math.floor(e.pts.length / 2)]!;
    for (const e of d) for (const o of l) if (e.way === o.way && e.way !== '' && !e.id.startsWith('link:')) {
      const both = e.pts.slice(1, -1).some((p) => o.pts.some((q) => near(p, q, 0.05)));
      assert.ok(!both, `${e.id} in ${S.a || 'almhult'} and ${o.id} in ${S.b} share road (${mid(e)})`);
    }
    for (const k of [S.a, S.b]) {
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
      const b = JSON.parse(readFileSync(join(root, `${dir(k)}buses.json`), 'utf8')) as { shapes: { pts: number[] }[] };
      for (const s of b.shapes) for (let i = 0; i + 1 < s.pts.length; i += 2) {
        const p = [s.pts[i]!, s.pts[i + 1]!];
        assert.ok(!offPts.some((q) => near(p, q, 20)), `${k}'s bus path at ${p} on what its graph lost`);
      }
    }
  }
});

test('no town drives on past where the far roads end: its own roads out of the kommun end there as a road out does', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile, k = loadBorder(root);
  const keys = ['', ...readdirSync(join(root, 'town/areas')).filter((d) => existsSync(join(root, 'town/areas', d, 'roads.gen.json')))];
  for (const key of keys) {
    const g = withLinks(JSON.parse(readFileSync(join(root, key ? `town/areas/${key}/roads.gen.json` : 'town/roads.gen.json'), 'utf8')) as RoadsJson, key, f);
    const past = g.edges.filter((e) => e.pts.some((p) => outsideBy(k, p[0]!, p[1]!) > BEYOND.roads + 1)).map((e) => e.id);
    assert.deepEqual(past, [], `${key || 'almhult'}: roads past the border`);
  }
  // the six that went on out (by 1.5 to 4.5 km; two of Pjätteryd's) end at the line, each in a dead end there
  const ends = f.graphs.flatMap((g) => g.nodes.filter((n) => /^out:[a-z]+-n\d+$/.test(n.id) && !OUT.some((O) => n.id === `out:${O.key || 'almhult'}-${O.end}`)).map((n) => `${g.key}:${Math.round(outsideBy(k, n.x, n.z))}`));
  assert.deepEqual(ends.map((e) => e.split(':')[0]).sort(), ['goteryd', 'haradsback', 'liatorp', 'pjatteryd', 'pjatteryd', 'virestad']);
  for (const e of ends) assert.ok(Math.abs(Number(e.split(':')[1]) - (BEYOND.roads - 2)) <= 1, e);
});

test('pastBorder: a road that ends out past the line is cut there, either way round; one that comes back in is an error', () => {
  // a kommun 1000 m square: the line is BEYOND.roads - 2 m east of it
  const k = { rings: [[0, 0, 1000, 0, 1000, 1000, 0, 1000]] };
  const e = (id: string, from: string, to: string, pts: number[][]) => ({ id, way: 'w1', from, to, kind: 'secondary', drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts });
  const node = (id: string, x: number) => ({ id, x, z: 500 });
  const G = { nodes: [node('a', 500), node('b', 900), node('c', 3000), node('d', 900)], edges: [e('e0', 'a', 'b', [[500, 500], [900, 500]]), e('e1', 'b', 'c', [[900, 500], [3000, 500]]), e('e2', 'a', 'd', [[500, 500], [900, 520]])] };
  const r = pastBorder('t', G, k);
  assert.deepEqual(r.cut, ['e1']);
  const end = r.nodes.find((n) => n.id === 'out:t-c')!;
  assert.ok(Math.abs(end.x - (1000 + BEYOND.roads - 2)) < 0.05, `${end.x}`);
  assert.equal(r.edges[0]!.from, 'b');
  assert.equal(r.edges.at(-1)!.to, 'out:t-c');
  for (const x of r.edges) assert.ok(Math.hypot(x.pts.at(-1)![0]! - x.pts[0]![0]!, 0) <= PIECE + 0.5);
  // the other way round: the end out there is `from`, and the kept road still runs from it
  const R = pastBorder('t', { nodes: G.nodes, edges: [G.edges[0]!, e('e1', 'c', 'b', [[3000, 500], [900, 500]])] }, k);
  assert.equal(R.edges[0]!.from, 'out:t-c');
  assert.equal(R.edges.at(-1)!.to, 'b');
  // out and back in, and a road out there that isn't a dead end, are not cut but refused
  assert.throws(() => pastBorder('t', { nodes: G.nodes, edges: [e('x', 'a', 'b', [[500, 500], [3000, 500], [900, 520]])] }, k), /isn't a road that ends out there/);
  assert.throws(() => pastBorder('t', { nodes: G.nodes, edges: [G.edges[1]!, e('y', 'c', 'd', [[3000, 500], [900, 520]])] }, k), /isn't a road that ends out there/);
});

test('Häradsbäck - Älmhult: line 130\'s old road by Bråthult leaves riksväg 120 and meets it again, and its road into Älmhult meets riksväg 120 by the slip road', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
  const road = (key: string, file: string) => withLinks(JSON.parse(readFileSync(join(root, file), 'utf8')) as RoadsJson, key, f);
  const len = (e: { pts: number[][] }) => e.pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0]! - e.pts[i - 1]![0]!, p[1]! - e.pts[i - 1]![1]!) : 0), 0);
  // the old road: both its ends on Häradsbäck's half of riksväg 120 (its hand-over is west of them), a road of the
  // graph's own from one junction to the other
  const h = road('haradsback', 'town/areas/haradsback/roads.gen.json'), old = h.edges.filter((e) => e.id.startsWith('road:link:haradsback-almhult:join0'));
  const total = old.reduce((t, e) => t + len(e), 0);
  assert.ok(total > 3000 && total < 4000, `${total} m`);
  for (const id of ['link:haradsback-almhult:join0', 'link:haradsback-almhult:join1']) {
    assert.ok(h.nodes.some((n) => n.id === id), id);
    assert.equal(h.edges.filter((e) => e.from === id || e.to === id).length, 3, `${id}: a junction of three roads`);
  }
  const reach = new Set(['link:haradsback-almhult:join0']), todo = [...reach];
  while (todo.length) { const n = todo.pop()!; for (const e of old) { const o = e.from === n ? e.to : e.to === n ? e.from : null; if (o && !reach.has(o)) { reach.add(o); todo.push(o); } } }
  assert.ok(reach.has('link:haradsback-almhult:join1'), 'the old road runs from one junction to the other');
  // Älmhult: the tertiary road south-west into the town (line 130's way in) meets the link where it merges into the
  // carriageways, by the slip road
  const a = road('', 'town/roads.gen.json'), slip = a.edges.find((e) => e.id === 'link:haradsback-almhult:almhult:slip:0')!;
  assert.deepEqual([slip.from, slip.to], ['link:haradsback-almhult:almhult:merge', 'n2661440379']);
  assert.ok(len(slip) < 2 * MERGE, `${len(slip)} m`);
});

test('joinOn: the end of a road that leaves the line, put into the line; none where no road leaves', () => {
  const road = (k: string, ...p: number[]) => ({ k, w: 6.5, l: 2, p: p.map((v) => v * 10) });
  const main = road('secondary', 0, 0, 100, 0), side = road('tertiary', 40, 0.4, 40, 80), far = road('tertiary', 60, 30, 60, 90);
  const line: XZ[] = [[0, 0], [100, 0]];
  const j = joinOn([main, side, far], line, [main], [45, 0])!;
  assert.deepEqual(j.at, [40, 0.4]);
  assert.deepEqual(j.line, [[0, 0], [40, 0.4], [100, 0]]);
  assert.equal(joinOn([main, side, far], line, [main], [80, 0]), null, 'side is 40 m off, far 30 m from the line');
  // the line's own pieces are no junction
  assert.equal(joinOn([main], line, [main], [0, 0]), null);
});

test('sideEdges: a cut at a junction is a node of its own, with the id given', () => {
  const line: XZ[] = [[0, 0], [150, 0], [300, 0]], s = sideEdges(line, 'end', 'hand', 'p', [], { w: 6.5, l: 2 }, [{ at: [150, 0], id: 'p:join0' }]);
  assert.deepEqual(s.nodes.map((n) => n.id), ['p:join0']);
  assert.deepEqual(s.edges.map((e) => `${e.from}>${e.to}`), ['end>p:join0', 'p:join0>hand']);
});

test('offLine: how far a point is from a line, its ends included', () => {
  const line: XZ[] = [[0, 0], [100, 0], [100, 50]];
  assert.equal(offLine(line, [50, 8]), 8);
  assert.equal(offLine(line, [110, 20]), 10);
  assert.equal(offLine(line, [-3, -4]), 5);
});

test('twinEnds: a link meets a dual carriageway MERGE m out, one way to each carriageway as it drives', () => {
  const line: XZ[] = [[0, 0], [200, 0]], end = { id: 'e', x: 0, z: 0 }, twin = { id: 't', x: 0, z: 6 };
  // the end's carriageway leaves the town: cars come from it onto the link, and go into the town by the twin
  const out = twinEnds(line, end, false, twin, 'L', { w: 6.5, l: 2 });
  assert.deepEqual(out.node, { id: 'L:merge', x: MERGE, z: 0 });
  assert.deepEqual(out.line, [[MERGE, 0], [200, 0]]);
  assert.deepEqual(out.edges.map((e) => `${e.from}>${e.to} ${e.oneway} ${e.lanes}`), ['e>L:merge true 1', 'L:merge>t true 1']);
  assert.deepEqual(out.edges[0]!.pts, [[0, 0], [MERGE, 0]]);
  assert.deepEqual(out.edges[1]!.pts, [[MERGE, 0], [0, 6]]);
  // the other way round
  const into = twinEnds(line, end, true, twin, 'L', { w: 6.5, l: 2 });
  assert.deepEqual(into.edges.map((e) => `${e.from}>${e.to}`), ['L:merge>e', 't>L:merge']);
  assert.deepEqual(into.edges[0]!.pts, [[MERGE, 0], [0, 0]]);
  assert.deepEqual(into.nodes, []);
});

test('twinEnds: carriageways cut far apart along the road get the way to the twin in pieces no longer than PIECE', () => {
  // Älmhult's riksväg 120: the outbound carriageway ends some 160 m before the inbound one starts
  const line: XZ[] = [[0, 0], [400, 0]], end = { id: 'e', x: 0, z: 0 }, twin = { id: 't', x: -170, z: 6 };
  for (const endIn of [true, false]) {
    const t = twinEnds(line, end, endIn, twin, 'L', { w: 6.5, l: 2 });
    assert.deepEqual(t.nodes.map((n) => n.id), ['L:twin:n1']);
    const twins = t.edges.filter((e) => e.id.startsWith('L:twin'));
    assert.equal(twins.length, 2);
    for (const e of twins) assert.ok(Math.hypot(e.pts[1]![0]! - e.pts[0]![0]!, e.pts[1]![1]! - e.pts[0]![1]!) <= PIECE, `${e.id}: too long`);
    // one way through: twin > n1 > merge into the link, or merge > n1 > twin out of it
    const way = twins.map((e) => `${e.from}>${e.to}`);
    assert.deepEqual(way, endIn ? ['t>L:twin:n1', 'L:twin:n1>L:merge'] : ['L:merge>L:twin:n1', 'L:twin:n1>t']);
  }
});

test('Eneryda: riksväg 23 comes in from Liatorp on both carriageways, and leaves on both', () => {
  const f = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
  const g = withLinks(JSON.parse(readFileSync(join(root, 'town/areas/eneryda/roads.gen.json'), 'utf8')) as RoadsJson, 'eneryda', f);
  const L = LINKS.find((l) => l.b === 'eneryda')!;
  // where one can drive from `from`, keeping to one-way streets
  const reach = (from: string) => {
    const seen = new Set([from]), todo = [from];
    while (todo.length) {
      const n = todo.pop()!;
      for (const e of g.edges) {
        if (!e.drivable) continue;
        const o = e.from === n ? e.to : !e.oneway && e.to === n ? e.from : null;
        if (o && !seen.has(o)) { seen.add(o); todo.push(o); }
      }
    }
    return seen;
  };
  const link = 'link:liatorp-eneryda', village = 'n3931352788';
  assert.ok(reach(link).has(L.bTwin!), 'from Liatorp onto the northbound carriageway');
  assert.ok(reach(link).has(village), 'from Liatorp to the village');
  assert.ok(reach(village).has(L.bEnd), 'from the village down the southbound one');
  assert.ok(reach(L.bEnd).has(link), 'and on to Liatorp');
});
