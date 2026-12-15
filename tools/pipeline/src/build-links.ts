// The roads between the towns' road graphs that cars drive (links.ts; packages/traffic/src/links.ts runs them):
// town/links.gen.json, from the committed graphs (town/roads.gen.json, town/areas/<key>/roads.gen.json), the far
// blocks' roads (town/far/r*.json) and the line (town/line.gen.json). Deterministic: the same files give the same bytes.
//   node src/build-links.ts
// Run it after `pnpm build-far-roads`, or when a town's graph changes.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BEYOND, loadBorder, within, type Border } from './border.ts';
import { chain, handOver, joinOn, lengths, MERGE, PIECE, pointAt, sideEdges, twinEnds, offLine, JOINS, type RoadsEdge, type RoadsNode, type XZ } from './links.ts';

/** The links: the two graphs ('' Älmhult's, else town/areas/<key>/) and the dead end of the road in each; `bTwin`, where
 *  `b`'s end is a dual carriageway: the other carriageway's dead end (twinEnds, links.ts); `bSlip`, the dead end of a
 *  road that meets the carriageways there by a slip road, joined to the merge node; `joins`, where roads that later
 *  links start from leave this one (a node each, `<hand-over node>:join<n>`). */
export const LINKS: { a: string; aEnd: string; b: string; bEnd: string; bTwin?: string; bSlip?: string; kind: string; joins?: XZ[] }[] = [
    // Älmhult - Diö on G 600 (tertiary): 3.8 km between the graphs, over Södra stambanan on its bridge
    { a: '', aEnd: 'n27349319', b: 'dio', bEnd: 'n27348997', kind: 'tertiary' },
    // Liatorp - Eneryda, line 123's way: the road north out of Liatorp, then riksväg 23 to where it splits in two
    // carriageways south-west of Eneryda (the southbound one's end, then the northbound one's)
    { a: 'liatorp', aEnd: 'n42407471', b: 'eneryda', bEnd: 'n4278584540', bTwin: 'n4278584537', kind: 'primary' },
    // Liatorp - Virestad, line 129's way: riksväg 124 (Virdavägen) east out of Liatorp, then G 657 past Arnanäs
    { a: 'liatorp', aEnd: 'n10289592747', b: 'virestad', bEnd: 'n4247048374', kind: 'tertiary' },
    // Häradsbäck - Älmhult, line 130's way: riksväg 120 (Älmhultsvägen) west, 7.4 km between the graphs, to where
    // Älmhult's graph ends in two carriageways east of the town (the eastbound one's end, then the westbound one's);
    // there the tertiary road south-west into the town (line 130's way in) meets it by a slip road (bSlip).
    // Line 130 leaves it for the old road north of it by Bråthult, Kåraböke and Möllekulla: where that road leaves and
    // meets it again (joins, east then west), and that road as a link of its own (below)
    { a: 'haradsback', aEnd: 'n10537019286', b: '', bEnd: 'n11075374849', bTwin: 'n27349828', bSlip: 'n2661440379', kind: 'secondary', joins: [[8827, -766], [6207, -649]] },
    // line 130's way between those two: the old road, 3.5 km; both ends are on Häradsbäck's half of the link above (its
    // hand-over is west of them), so the road is Häradsbäck's graph's own
    { a: 'haradsback', aEnd: 'link:haradsback-almhult:join0', b: 'haradsback', bEnd: 'link:haradsback-almhult:join1', kind: 'tertiary' },
    // Delary - Hallaryd: the road south out of Delary (Delary's graph holds its whole way, w32793827, down to its
    // end 250 m short of Hallaryd's Kyrkbacken)
    { a: 'delary', aEnd: 'n278081984', b: 'hallaryd', bEnd: 'n10277824836', kind: 'tertiary' },
    // Delary - Göteryd, line 149's way: Hallandsvägen north-west out of Delary, then Nya Älmhultsvägen, which Göteryd's
    // graph holds whole from 300 m short of Delary's end west past Göteryd and out of the kommun towards Traryd (no
    // OUT: its own end is past the border already)
    { a: 'delary', aEnd: 'n369556548', b: 'goteryd', bEnd: 'n10168923023', kind: 'secondary' },
    // Älmhult - Pjätteryd, line 148's way: Ljungbyvägen north-west out of Älmhult, 463 m between the graphs
    { a: '', aEnd: 'n4031363468', b: 'pjatteryd', bEnd: 'n11818224185', kind: 'tertiary' },
];

/** The roads out of the kommun: from a graph's dead end over the far blocks' roads to where they end past the border
 *  (BEYOND.roads, border.ts). Cars drive out there and come in from there, as at any dead end, out of sight. */
export const OUT = [
    // the primary road south, towards Killeberg
    { key: '', end: 'n11075374917', kind: 'primary' },
    // the old road south, towards Loshult (Terminalgatan; line 562's way)
    { key: '', end: 'n755927999', kind: 'unclassified' },
    // riksväg 120 east out of Häradsbäck, towards Ryd (line 130's way)
    { key: 'haradsback', end: 'n10536960321', kind: 'secondary' },
    // Osbyvägen south out of Hallaryd, towards Osby
    { key: 'hallaryd', end: 'n3099221221', kind: 'tertiary' },
];

/** Two graphs that both hold the roads between their towns (each was cut out round its town with some margin): each
 *  road in `ways` is a link of its own, and each graph keeps its town's side of the hand-over, the rest cut off. */
export const SHARED = [
    // Diö - Liatorp: Växjövägen (tertiary, 2.4 km) and a small road west of it (1.7 km), both in both graphs
    { a: 'dio', b: 'liatorp', ways: ['w375809706', 'w362549064'] },
    // Älmhult - Delary: Hallandsvägen (secondary), west out of Älmhult, in both graphs
    { a: '', b: 'delary', ways: ['w32794934'] },
];

type FarRoad = { k: string; w: number; l: number; b?: string; y?: number; s?: { w: number; p: number[] }[]; p: number[] };
type Roads = { nodes: RoadsNode[]; edges: RoadsEdge[] };

/** town/links.gen.json's text, from the committed files under `root`. */
export function buildLinks(root: string): string {
    const graph = (k: string): Roads => JSON.parse(readFileSync(join(root, k ? `town/areas/${k}/roads.gen.json` : 'town/roads.gen.json'), 'utf8'));
    const far: FarRoad[] = readdirSync(join(root, 'town/far')).filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)).sort()
        .flatMap((n) => (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads);
    const line = JSON.parse(readFileSync(join(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
    const graphs = new Map<string, Roads & { cut: string[] }>(), links: { a: string; b: string; node: string; x: number; z: number; length: number }[] = [];
    for (const L of LINKS) {
        const A = graph(L.a), B = graph(L.b);
        // an end is a node of the town's graph, or of a link made before (a road that leaves that link out there)
        const nodeOf = (G: Roads, k: string, id: string) => G.nodes.find((n) => n.id === id) ?? graphs.get(k)?.nodes.find((n) => n.id === id);
        const ea = nodeOf(A, L.a, L.aEnd), eb = nodeOf(B, L.b, L.bEnd);
        if (!ea || !eb) throw new Error(`links: ${!ea ? L.aEnd : L.bEnd} is no node of ${(!ea ? L.a : L.b) || 'almhult'}'s graph, nor of its half of a link made before`);
        const c = chain(far, [ea.x, ea.z], [eb.x, eb.z], L.kind);
        if (!c) throw new Error(`links: no road from ${L.aEnd} to ${L.bEnd}`);
        // a second road between the same two towns gets a name of its own (as SHARED's: link:dio-liatorp-2)
        const same = links.filter((l) => l.a === L.a && l.b === L.b).length;
        const node = `link:${L.a || 'almhult'}-${L.b || 'almhult'}${same ? `-${same + 1}` : ''}`;
        // where a road that a later link starts from leaves this one: a node there (<node>:join<n>), on its half
        const joins = (L.joins ?? []).map((q, n) => {
            const j = joinOn(far, c.line, c.pieces, q);
            if (!j) throw new Error(`links: no road leaves ${node} near (${q.join(', ')})`);
            c.line = j.line;
            return { at: j.at, id: `${node}:join${n}` };
        });
        const road = { w: Math.max(...(c.pieces as FarRoad[]).map((r) => r.w)), l: 2 };
        if (L.a === L.b) {
            // both ends in one graph (a road that leaves a link and meets it again on the same graph's half): no
            // hand-over, the road is that graph's own
            const g = graphs.get(L.a) ?? graphs.set(L.a, { nodes: [], edges: [], cut: [] }).get(L.a)!;
            const side = sideEdges(c.line, L.aEnd, L.bEnd, `road:${L.aEnd}`, [], road);
            g.nodes.push(...side.nodes);
            g.edges.push(...side.edges);
            continue;
        }
        // what the hand-over keeps clear of: junctions on it (other roads' ends), bridges and their ramps, the line
        const avoid: XZ[] = [];
        const on = (p: XZ) => offLine(c.line, p) < JOINS;
        // not the far blocks' copy of a graph's own road, which ends where the link starts at that graph's dead end
        // (no junction: the dead end is one road's); an end on a link made before is a junction and stays
        const own = (p: XZ) => [[A, ea], [B, eb]].some(([G, e]) => (G as Roads).nodes.includes(e as RoadsNode) && Math.hypot(p[0] - (e as RoadsNode).x, p[1] - (e as RoadsNode).z) < JOINS);
        for (const r of far) {
            if (c.pieces.includes(r as never)) continue;
            const n = r.p.length;
            for (const p of [[r.p[0]! / 10, r.p[1]! / 10], [r.p[n - 2]! / 10, r.p[n - 1]! / 10]] as XZ[]) if (on(p) && !own(p)) avoid.push(p);
        }
        const decks: XZ[] = [];
        for (const r of c.pieces as FarRoad[]) {
            // a bridge the light ground lays on the ground (far-bridges.ts) is road like any other: no deck, no ramps
            if (!r.b || r.b === 'ground') continue;
            for (let i = 0; i + 1 < r.p.length; i += 2) { avoid.push([r.p[i]! / 10, r.p[i + 1]! / 10]); decks.push([r.p[i]! / 10, r.p[i + 1]! / 10]); }
            for (const s of r.s ?? []) for (let i = 0; i + 2 < s.p.length; i += 3) avoid.push([s.p[i]! / 10, s.p[i + 1]! / 10]);
        }
        for (const e of line.edges) for (const p of e.pts) avoid.push([p[0], p[2]]);
        const h = handOver(c.line, avoid);
        if (!h) throw new Error(`links: no clear straight for the hand-over between ${L.a || 'almhult'} and ${L.b || 'almhult'}`);
        const cum = lengths(c.line);
        let i = 0;
        while (i + 1 < c.line.length && cum[i + 1]! <= h.s) i++;
        const at = h.at;
        const toA = [...c.line.slice(0, i + 1), at], toB = [at, ...c.line.slice(i + 1)].reverse();
        for (const [k, G, half, end, twin] of [[L.a, A, toA, L.aEnd, undefined], [L.b, B, toB, L.bEnd, L.bTwin]] as const) {
            const g = graphs.get(k) ?? graphs.set(k, { nodes: [], edges: [], cut: [] }).get(k)!;
            const prefix = `${node}:${k || 'almhult'}`;
            let line: XZ[] = half, start: string = end;
            if (twin) {
                // a dual carriageway at the graph's end: the link meets both
                const endIn = G.edges.some((e) => e.oneway && e.from === end), t = twinEnds(half, nodeOf(G, k, end)!, endIn, nodeOf(G, k, twin)!, prefix, road);
                g.nodes.push(t.node, ...t.nodes);
                g.edges.push(...t.edges);
                line = t.line; start = t.node.id;
                // a road that meets the carriageways there too, by a slip road: its dead end, joined to the merge node
                if (L.bSlip) {
                    const s = nodeOf(G, k, L.bSlip);
                    if (!s || Math.hypot(s.x - t.node.x, s.z - t.node.z) > MERGE * 2) throw new Error(`links: ${L.bSlip} is no dead end of ${k || 'almhult'}'s graph by ${node}'s merge`);
                    g.edges.push(...sideEdges([[t.node.x, t.node.z], [s.x, s.z]], t.node.id, s.id, `${prefix}:slip`, [], road).edges);
                }
            }
            const side = sideEdges(line, start, node, prefix, decks, road, joins);
            g.nodes.push(...side.nodes, { id: node, x: Math.round(at[0] * 100) / 100, z: Math.round(at[1] * 100) / 100, control: 'link' });
            g.edges.push(...side.edges);
        }
        links.push({ a: L.a, b: L.b, node, x: Math.round(at[0] * 100) / 100, z: Math.round(at[1] * 100) / 100, length: Math.round(cum[cum.length - 1]!) });
        void pointAt;
    }
    const border = loadBorder(root), out: string[] = [];
    for (const O of OUT) {
        const from = graph(O.key).nodes.find((n) => n.id === O.end)!;
        // the ends of the far roads past the border: the one this road leads to first
        const ends = far.filter((r) => r.k === O.kind).flatMap((r) => [[r.p[0]! / 10, r.p[1]! / 10], [r.p[r.p.length - 2]! / 10, r.p[r.p.length - 1]! / 10]] as XZ[]).filter(([x, z]) => !within(border, x, z, BEYOND.roads - 2));
        const ways = ends.map((to) => chain(far, [from.x, from.z], to, O.kind)).filter((c) => c !== null).map((c) => ({ ...c, length: lengths(c.line)[c.line.length - 1]! })).sort((a, b) => a.length - b.length), w = ways[0];
        if (!w) throw new Error(`links: no road out of the kommun from ${O.end}`);
        const decks = (w.pieces as FarRoad[]).filter((r) => r.b).flatMap((r) => r.p.flatMap((v, i) => (i % 2 ? [] : [[v / 10, r.p[i + 1]! / 10] as XZ])));
        const node = `out:${O.key || 'almhult'}-${O.end}`, at = w.line[w.line.length - 1]!, g = graphs.get(O.key) ?? graphs.set(O.key, { nodes: [], edges: [], cut: [] }).get(O.key)!;
        const side = sideEdges(w.line, O.end, node, node, decks, { w: Math.max(...w.pieces.map((r) => r.w)), l: 2 });
        g.nodes.push(...side.nodes, { id: node, x: Math.round(at[0] * 100) / 100, z: Math.round(at[1] * 100) / 100 });
        g.edges.push(...side.edges);
        out.push(`${O.key || 'almhult'} out ${Math.round(w.length)} m to (${Math.round(at[0])}, ${Math.round(at[1])})`);
    }
    for (const S of SHARED) {
        const A = graph(S.a), B = graph(S.b);
        S.ways.forEach((w, n) => {
            const l = shared(A, B, w, far, line);
            const node = `link:${S.a || 'almhult'}-${S.b || 'almhult'}${n ? `-${n + 1}` : ''}`;
            for (const [k, G, keep] of [[S.a, A, (s: number) => s < l.s], [S.b, B, (s: number) => s > l.s]] as const) {
                const g = graphs.get(k) ?? graphs.set(k, { nodes: [], edges: [], cut: [] }).get(k)!;
                const side = cutAt(G, w, l.line, l.at, keep, node);
                g.nodes.push({ id: node, x: Math.round(l.at[0] * 100) / 100, z: Math.round(l.at[1] * 100) / 100, control: 'link' });
                g.nodes.push(...side.nodes);
                g.edges.push(...side.edges);
                g.cut.push(...side.cut);
            }
            links.push({ a: S.a, b: S.b, node, x: Math.round(l.at[0] * 100) / 100, z: Math.round(l.at[1] * 100) / 100, length: Math.round(l.length) });
        });
        for (const [k, G] of [[S.a, A], [S.b, B]] as const) cutOff(k, G, graphs.get(k)!);
    }
    // a town's own road that runs on out of the kommun ends where the far roads do (BEYOND.roads), as a road out does
    const keys = ['', ...readdirSync(join(root, 'town/areas')).filter((k) => existsSync(join(root, 'town/areas', k, 'roads.gen.json'))).sort()];
    for (const k of keys) {
        const G = graph(k), tails = pastBorder(k, G, border);
        if (!tails.cut.length) continue;
        const g = graphs.get(k) ?? graphs.set(k, { nodes: [], edges: [], cut: [] }).get(k)!;
        g.nodes.push(...tails.nodes);
        g.edges.push(...tails.edges);
        g.cut.push(...tails.cut);
        cutOff(k, G, g);
        out.push(...tails.cut.map((id) => `${k || 'almhult'}'s ${id} ends past the border`));
    }
    const text = JSON.stringify({
        generated: 'tools/pipeline/src/build-links.ts - do not edit',
        note: 'Roads between two towns\' graphs, and out of the kommun (a dead end past its border): each graph\'s half, ending at the hand-over node (control link), added to its roads.gen.json where it is loaded (packages/traffic/src/links.ts).',
        links,
        graphs: [...graphs].sort((a, b) => a[0].localeCompare(b[0])).map(([key, g]) => ({ key, nodes: g.nodes, edges: g.edges, cut: g.cut })),
    }) + '\n';
    console.log(`links: ${[...links.map((l) => `${l.a || 'almhult'}-${l.b || 'almhult'} ${l.length} m, hand-over at (${l.x}, ${l.z})`), ...out].join('; ')}, ${(text.length / 1024).toFixed(1)} kB`);
    return text;
}

const edgeLength = (e: RoadsEdge) => { let L = 0; for (let i = 1; i < e.pts.length; i++) L += Math.hypot(e.pts[i]![0]! - e.pts[i - 1]![0]!, e.pts[i]![1]! - e.pts[i - 1]![1]!); return L; };

/** Way `w` as both graphs hold it, from `A`'s town to `B`'s, and its hand-over: clear of every junction either graph
 *  has on it, of bridges and of the line. */
function shared(A: Roads, B: Roads, w: string, far: FarRoad[], rail: { edges: { pts: [number, number, number][] }[] }) {
    const order = (g: Roads) => g.edges.filter((e) => e.way === w).sort((a, b) => Number(a.id.split(':')[1]) - Number(b.id.split(':')[1]));
    const line: XZ[] = [];
    for (const e of order(A)) for (const p of e.pts) if (!line.length || Math.hypot(p[0]! - line[line.length - 1]![0], p[1]! - line[line.length - 1]![1]) > 0.05) line.push([p[0]!, p[1]!]);
    if (line.length < 2) throw new Error(`links: ${w} is not in both graphs`);
    // from A's town: the end nearer the middle of A's graph
    const mid = (g: Roads): XZ => [g.nodes.reduce((t, n) => t + n.x, 0) / g.nodes.length, g.nodes.reduce((t, n) => t + n.z, 0) / g.nodes.length];
    const ma = mid(A), d = (p: XZ) => Math.hypot(p[0] - ma[0], p[1] - ma[1]);
    if (d(line[0]!) > d(line[line.length - 1]!)) line.reverse();
    const on = (p: XZ) => line.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 2);
    const avoid: XZ[] = [];
    for (const g of [A, B]) {
        const deg = new Map<string, number>();
        for (const e of g.edges) if (e.drivable) for (const n of [e.from, e.to]) deg.set(n, (deg.get(n) ?? 0) + 1);
        for (const n of g.nodes) if ((deg.get(n.id) ?? 0) >= 3 && on([n.x, n.z])) avoid.push([n.x, n.z]);
        for (const e of g.edges) if (e.way !== w && e.drivable) for (const p of [e.pts[0]!, e.pts[e.pts.length - 1]!]) if (on([p[0]!, p[1]!])) avoid.push([p[0]!, p[1]!]);
    }
    for (const r of far) if (r.b) for (let i = 0; i + 1 < r.p.length; i += 2) { const p: XZ = [r.p[i]! / 10, r.p[i + 1]! / 10]; if (line.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 10)) avoid.push(p); }
    for (const e of rail.edges) for (const p of e.pts) avoid.push([p[0], p[2]]);
    const h = handOver(line, avoid);
    if (!h) throw new Error(`links: no clear straight for the hand-over on ${w}`);
    const cum = lengths(line);
    return { line, s: h.s, at: h.at, length: cum[cum.length - 1]! };
}

/** Graph `G`'s side of way `w` cut at `at`: its edges past it cut off, the one across it shortened to end at the
 *  hand-over node `node`. `keep` says which places along `line` (m from A's town) are this graph's. */
function cutAt(G: Roads, w: string, line: XZ[], at: XZ, keep: (s: number) => boolean, node: string): { nodes: RoadsNode[]; edges: RoadsEdge[]; cut: string[] } {
    const cum = lengths(line);
    const sOf = (p: number[]) => { const i = line.findIndex((q) => Math.hypot(q[0] - p[0]!, q[1] - p[1]!) < 0.05); if (i < 0) throw new Error(`links: ${w} differs between the graphs`); return cum[i]!; };
    const nodes: RoadsNode[] = [], edges: RoadsEdge[] = [], cut: string[] = [];
    for (const e of G.edges) {
        if (e.way !== w) continue;
        const ss = e.pts.map(sOf);
        if (ss.every(keep)) continue;
        cut.push(e.id);
        if (!ss.some(keep)) continue;
        const r = (p: XZ) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
        const fromKept = keep(ss[0]!);
        const pts = fromKept ? [...e.pts.filter((_, i) => keep(ss[i]!)), r(at)] : [r(at), ...e.pts.filter((_, i) => keep(ss[i]!))];
        nodes.push(...pieces({ ...e, id: `${e.id}:${node}`, from: fromKept ? e.from : node, to: fromKept ? node : e.to, pts }, edges));
    }
    return { nodes, edges, cut };
}

/** The roads of graph `G` that run on out past where the far roads end (BEYOND.roads past the border, where no ground
 *  is drawn), each cut there and ending in a dead end (`out:<key>-<its node out there>`): a road whose end out there is
 *  a dead end of the graph, crossing that line once. Any other road out there is an error, to be looked at. */
export function pastBorder(key: string, G: Roads, border: Border): { nodes: RoadsNode[]; edges: RoadsEdge[]; cut: string[] } {
    const deg = new Map<string, number>(), res = { nodes: [] as RoadsNode[], edges: [] as RoadsEdge[], cut: [] as string[] };
    for (const e of G.edges) for (const n of [e.from, e.to]) deg.set(n, (deg.get(n) ?? 0) + 1);
    const seen = (p: number[]) => within(border, p[0]!, p[1]!, BEYOND.roads - 2);
    for (const e of G.edges) {
        const inside = e.pts.map(seen);
        if (inside.every(Boolean)) continue;
        const toOut = !inside[inside.length - 1] && deg.get(e.to) === 1, fromOut = !inside[0] && deg.get(e.from) === 1;
        // the points from the end in the kommun's side, outwards: seen ones, then only ones past
        const pts = toOut ? e.pts : [...e.pts].reverse(), k = (toOut ? inside : [...inside].reverse()).indexOf(false);
        if (toOut === fromOut || pts.slice(k).some(seen)) throw new Error(`links: ${key || 'almhult'}'s ${e.id} runs past the border and isn't a road that ends out there`);
        // where it crosses the line, to a centimetre
        let lo = pts[k - 1]!, hi = pts[k]!;
        for (let i = 0; i < 24; i++) { const m = [(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2]; if (seen(m)) lo = m; else hi = m; }
        const end = toOut ? e.to : e.from, node = `out:${key || 'almhult'}-${end}`, at = [Math.round(lo[0]! * 100) / 100, Math.round(lo[1]! * 100) / 100];
        const kept = [...pts.slice(0, k), at];
        res.cut.push(e.id);
        res.nodes.push({ id: node, x: at[0]!, z: at[1]! });
        res.nodes.push(...pieces(toOut ? { ...e, id: `${e.id}:${node}`, to: node, pts: kept } : { ...e, id: `${e.id}:${node}`, from: node, pts: kept.reverse() }, res.edges));
    }
    return res;
}

/** `e` in pieces of at most PIECE m (cars come onto a lane only where it is shown: a long one gets none), pushed to
 *  `out`; the nodes between them. */
function pieces(e: RoadsEdge, out: RoadsEdge[]): RoadsNode[] {
    const fine: number[][] = [e.pts[0]!];
    for (let i = 1; i < e.pts.length; i++) {
        const a = e.pts[i - 1]!, b = e.pts[i]!, n = Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) / PIECE);
        for (let k = 1; k <= n; k++) fine.push(k === n ? b : [Math.round((a[0]! + ((b[0]! - a[0]!) * k) / n) * 100) / 100, Math.round((a[1]! + ((b[1]! - a[1]!) * k) / n) * 100) / 100]);
    }
    const nodes: RoadsNode[] = [];
    let from = e.from, cur = [fine[0]!], run = 0, k = 0;
    for (let i = 1; i < fine.length; i++) {
        const p = fine[i]!;
        cur.push(p);
        run += Math.hypot(p[0]! - fine[i - 1]![0]!, p[1]! - fine[i - 1]![1]!);
        if (i < fine.length - 1 && run + Math.hypot(fine[i + 1]![0]! - p[0]!, fine[i + 1]![1]! - p[1]!) > PIECE) {
            const id = `${e.id}:n${k}`;
            nodes.push({ id, x: p[0]!, z: p[1]! });
            out.push({ ...e, id: `${e.id}:${k++}`, from, to: id, pts: cur });
            from = id; cur = [p]; run = 0;
        }
    }
    out.push({ ...e, id: `${e.id}:${k}`, from, to: e.to, pts: cur });
    return nodes;
}

/** After the cuts: what of graph `G` no longer reaches its town (driven, or a driveway) is cut off too, and must
 *  hold nothing of worth (a garage, a bus): it is listed. */
function cutOff(key: string, G: Roads, add: { edges: RoadsEdge[]; cut: string[] }) {
    const edges = [...G.edges.filter((e) => !add.cut.includes(e.id)), ...add.edges];
    const adj = new Map<string, RoadsEdge[]>();
    for (const e of edges) if (e.drivable) for (const n of [e.from, e.to]) (adj.get(n) ?? adj.set(n, []).get(n)!).push(e);
    const comps: RoadsEdge[][] = [], seen = new Set<string>();
    for (const e0 of edges) {
        if (!e0.drivable || seen.has(e0.id)) continue;
        const c: RoadsEdge[] = [], st = [e0];
        seen.add(e0.id);
        while (st.length) { const e = st.pop()!; c.push(e); for (const n of [e.from, e.to]) for (const f of adj.get(n) ?? []) if (!seen.has(f.id)) { seen.add(f.id); st.push(f); } }
        comps.push(c);
    }
    comps.sort((a, b) => b.length - a.length);
    // what was one piece with the town before the cut and isn't now
    const before = new Set<string>();
    { const adj0 = new Map<string, RoadsEdge[]>(); for (const e of G.edges) if (e.drivable) for (const n of [e.from, e.to]) (adj0.get(n) ?? adj0.set(n, []).get(n)!).push(e);
      const big = comps[0]![0]!, st = [big]; before.add(big.id);
      while (st.length) { const e = st.pop()!; for (const n of [e.from, e.to]) for (const f of adj0.get(n) ?? []) if (!before.has(f.id)) { before.add(f.id); st.push(f); } } }
    const off = comps.slice(1).flat().filter((e) => before.has(e.id));
    if (off.length) throw new Error(`links: cutting ${key || 'almhult'}'s graph leaves ${off.map((e) => e.id).join(', ')} apart from its town`);
    // the cut edges less what is kept of them (their pieces, `<cut id>:<node>:<k>`), not the roads out added beside them
    const km = G.edges.filter((e) => add.cut.includes(e.id)).reduce((t, e) => t + edgeLength(e), 0) - add.edges.filter((e) => add.cut.some((c) => e.id.startsWith(`${c}:`))).reduce((t, e) => t + edgeLength(e), 0);
    console.log(`links: ${key || 'almhult'}'s graph: ${add.cut.length} edges cut, ${(km / 1000).toFixed(2)} km of road off it`);
}

if (import.meta.main) {
    const root = join(import.meta.dirname, '../../..');
    writeFileSync(join(root, 'town/links.gen.json'), buildLinks(root));
}
