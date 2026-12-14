// The roads between the towns' road graphs that cars drive (links.ts; packages/traffic/src/links.ts runs them):
// town/links.gen.json, from the committed graphs (town/roads.gen.json, town/areas/<key>/roads.gen.json), the far
// blocks' roads (town/far/r*.json) and the line (town/line.gen.json). Deterministic: the same files give the same bytes.
//   node src/build-links.ts
// Run it after `pnpm build-far-roads`, or when a town's graph changes.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chain, handOver, lengths, pointAt, sideEdges, type RoadsEdge, type RoadsNode, type XZ } from './links.ts';

/** The links: the two graphs ('' Älmhult's, else town/areas/<key>/) and the dead end of the road in each. */
export const LINKS = [
    // Älmhult - Diö on G 600 (tertiary): 3.8 km between the graphs, over Södra stambanan on its bridge
    { a: '', aEnd: 'n27349319', b: 'dio', bEnd: 'n27348997', kind: 'tertiary' },
    // Älmhult - Killeberg on the primary road south (väg 120? OSM's primary): 3.4 km, over the line on its bridge (-1198, 5622)
    { a: '', aEnd: 'n11075374917', b: 'killeberg', bEnd: 'n1102652642', kind: 'primary' },
    // Killeberg - Osby on the primary road: 5.5 km
    { a: 'killeberg', aEnd: 'n476982601', b: 'osby', bEnd: 'n476982657', kind: 'primary' },
];

type FarRoad = { k: string; w: number; l: number; b?: string; y?: number; s?: { w: number; p: number[] }[]; p: number[] };
type Roads = { nodes: RoadsNode[]; edges: RoadsEdge[] };

/** town/links.gen.json's text, from the committed files under `root`. */
export function buildLinks(root: string): string {
    const graph = (k: string): Roads => JSON.parse(readFileSync(join(root, k ? `town/areas/${k}/roads.gen.json` : 'town/roads.gen.json'), 'utf8'));
    const far: FarRoad[] = readdirSync(join(root, 'town/far')).filter((n) => /^r-?\d+_-?\d+\.json$/.test(n)).sort()
        .flatMap((n) => (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads);
    const line = JSON.parse(readFileSync(join(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
    const graphs = new Map<string, Roads>(), links: { a: string; b: string; node: string; x: number; z: number; length: number }[] = [];
    for (const L of LINKS) {
        const A = graph(L.a), B = graph(L.b);
        const ea = A.nodes.find((n) => n.id === L.aEnd)!, eb = B.nodes.find((n) => n.id === L.bEnd)!;
        const c = chain(far, [ea.x, ea.z], [eb.x, eb.z], L.kind);
        if (!c) throw new Error(`links: no road from ${L.aEnd} to ${L.bEnd}`);
        // what the hand-over keeps clear of: junctions on it (other roads' ends), bridges and their ramps, the line
        const avoid: XZ[] = [];
        const on = (p: XZ) => c.line.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 2);
        for (const r of far) {
            if (c.pieces.includes(r as never)) continue;
            const n = r.p.length;
            for (const p of [[r.p[0]! / 10, r.p[1]! / 10], [r.p[n - 2]! / 10, r.p[n - 1]! / 10]] as XZ[]) if (on(p)) avoid.push(p);
        }
        const decks: XZ[] = [];
        for (const r of c.pieces as FarRoad[]) {
            if (!r.b) continue;
            for (let i = 0; i + 1 < r.p.length; i += 2) { avoid.push([r.p[i]! / 10, r.p[i + 1]! / 10]); decks.push([r.p[i]! / 10, r.p[i + 1]! / 10]); }
            for (const s of r.s ?? []) for (let i = 0; i + 2 < s.p.length; i += 3) avoid.push([s.p[i]! / 10, s.p[i + 1]! / 10]);
        }
        for (const e of line.edges) for (const p of e.pts) avoid.push([p[0], p[2]]);
        const h = handOver(c.line, avoid);
        if (!h) throw new Error(`links: no clear straight for the hand-over between ${L.a || 'almhult'} and ${L.b}`);
        const cum = lengths(c.line);
        let i = 0;
        while (i + 1 < c.line.length && cum[i + 1]! <= h.s) i++;
        const at = h.at, node = `link:${L.a || 'almhult'}-${L.b}`;
        const toA = [...c.line.slice(0, i + 1), at], toB = [at, ...c.line.slice(i + 1)].reverse();
        const road = { w: Math.max(...(c.pieces as FarRoad[]).map((r) => r.w)), l: 2 };
        for (const [k, half, end] of [[L.a, toA, L.aEnd], [L.b, toB, L.bEnd]] as const) {
            const g = graphs.get(k) ?? graphs.set(k, { nodes: [], edges: [] }).get(k)!;
            const side = sideEdges(half, end, node, `${node}:${k || 'almhult'}`, decks, road);
            g.nodes.push(...side.nodes, { id: node, x: Math.round(at[0] * 100) / 100, z: Math.round(at[1] * 100) / 100, control: 'link' });
            g.edges.push(...side.edges);
        }
        links.push({ a: L.a, b: L.b, node, x: Math.round(at[0] * 100) / 100, z: Math.round(at[1] * 100) / 100, length: Math.round(cum[cum.length - 1]!) });
        void pointAt;
    }
    const text = JSON.stringify({
        generated: 'tools/pipeline/src/build-links.ts - do not edit',
        note: 'Roads between two towns\' graphs: each graph\'s half, ending at the hand-over node (control link), added to its roads.gen.json where it is loaded (packages/traffic/src/links.ts).',
        links,
        graphs: [...graphs].sort((a, b) => a[0].localeCompare(b[0])).map(([key, g]) => ({ key, nodes: g.nodes, edges: g.edges })),
    }) + '\n';
    console.log(`links: ${links.map((l) => `${l.a || 'almhult'}-${l.b} ${l.length} m, hand-over at (${l.x}, ${l.z})`).join('; ')}, ${(text.length / 1024).toFixed(1)} kB`);
    return text;
}

if (import.meta.main) {
    const root = join(import.meta.dirname, '../../..');
    writeFileSync(join(root, 'town/links.gen.json'), buildLinks(root));
}
