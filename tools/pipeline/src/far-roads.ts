// The roads beyond the towns' tiles, for the light ground (apps/client/src/world/light/roads.ts): the parts of
// the towns' road graphs (where cars drive) and of the region's bigger roads that lie outside every town
// tile, cut exactly at the tile edges where they go in, simplified, and split by far block. Pure.

export type XZ = [number, number];
/** A road as the graphs have it (tools/pipeline/src/roads.ts RoadEdge, the parts used). */
export type RoadLine = { way: string; kind: string; width: number; lanes: number; oneway: boolean; surface?: string; bridge?: boolean; tunnel?: boolean; pts: XZ[] };
/** A bridge's verdict on the light ground (far-bridges.ts): its road lies on the ground, or why it keeps its gap. */
export type Bridge = 'ground' | 'rail' | 'over' | 'dip' | 'ramp' | 'long';
/** A road of a far block's file: kind, carriageway width (m), lanes, one way (1), gravel (1), bridge (1 until
 *  far-bridges.ts has judged it, then its verdict), and its points x, z, x, z, … in decimetres. */
export type FarRoad = { k: string; w: number; l: number; o?: 1; g?: 1; b?: 1 | Bridge; p: number[];
  /** a bridge over the line with ramps ('over', far-ramps.ts): its deck's road height (cm), and each road down from
   *  it with the bank's top along it: half width with shoulder (m), x, z (dm) and y (cm) */
  y?: number; s?: { w: number; p: number[] }[];
  /** a bridge over a dip ('dip'): its road's height at its two ends (cm), the ground drawn there (far-bridges.ts) */
  d?: number[] };

/** The far blocks' size (m), as build-far.ts's FAR. */
export const BLOCK = 5000;
/** How far a simplified line may stray from the graph's (m): the cars drive the graph's own line. */
export const TOLERANCE = 0.3;
/** What isn't drawn as a road out there: footways and paths are the ground's. */
const DRAWN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'track', 'road',
    'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const GRAVEL = new Set(['gravel', 'unpaved', 'dirt', 'compacted', 'fine_gravel', 'ground', 'grass', 'earth', 'pebblestone', 'sand']);

export const drawn = (r: { kind: string }) => DRAWN.has(r.kind);
export const gravel = (r: { kind: string; surface?: string }) => (r.surface ? GRAVEL.has(r.surface) : r.kind === 'track');

/** The parts of `pts` outside every tile `inTile(tx, ty)` says is there (250 m tiles, x east, z = -north),
 *  cut exactly where the line crosses a tile's edge. */
export function outsideTiles(pts: XZ[], inTile: (tx: number, ty: number) => boolean): XZ[][] {
    const out: XZ[][] = [];
    let cur: XZ[] = [];
    const tileAt = (x: number, z: number) => inTile(Math.floor(x / 250), Math.floor(-z / 250));
    const flush = () => { if (cur.length >= 2) out.push(cur); cur = []; };
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!;
        // where the segment crosses the 250 m grid lines, in order along it
        const ts = [0, 1];
        const cross = (p: number, q: number) => {
            const lo = Math.min(p, q), hi = Math.max(p, q);
            for (let g = Math.ceil(lo / 250) * 250; g <= hi; g += 250) if (q !== p) { const t = (g - p) / (q - p); if (t > 0 && t < 1) ts.push(t); }
        };
        cross(a[0], b[0]); cross(a[1], b[1]);
        ts.sort((p, q) => p - q);
        for (let k = 0; k + 1 < ts.length; k++) {
            const t0 = ts[k]!, t1 = ts[k + 1]!;
            if (t1 - t0 < 1e-9) continue;
            const at = (t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            const m = at((t0 + t1) / 2), p0 = at(t0), p1 = at(t1);
            if (tileAt(m[0], m[1])) { flush(); continue; }
            const last = cur[cur.length - 1];
            if (!last || Math.hypot(last[0] - p0[0], last[1] - p0[1]) > 1e-6) { flush(); cur.push(p0); }
            cur.push(p1);
        }
    }
    flush();
    return out;
}

/** Douglas-Peucker: the points of `pts` that keep it within `tol` m of itself (the ends always). */
export function simplify(pts: XZ[], tol = TOLERANCE): XZ[] {
    if (pts.length <= 2) return pts.slice();
    const keep = new Uint8Array(pts.length);
    keep[0] = 1; keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [s, e] = stack.pop()!;
        const a = pts[s]!, b = pts[e]!, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        let best = -1, bi = -1;
        for (let i = s + 1; i < e; i++) {
            const p = pts[i]!;
            const d = l < 1e-9 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs(dx * (a[1] - p[1]) - dz * (a[0] - p[0])) / l;
            if (d > best) { best = d; bi = i; }
        }
        if (best > tol) { keep[bi] = 1; stack.push([s, bi], [bi, e]); }
    }
    return pts.filter((_, i) => keep[i]);
}

/** The blocks a line touches (5 km, ids "<bx>_<by>", by = floor(-z / 5000)), each with the part in it, cut at
 *  the block edges (so a cell needs only its block's file). */
export function byBlock(pts: XZ[]): Map<string, XZ[][]> {
    const out = new Map<string, XZ[][]>();
    for (const part of splitBlocks(pts)) {
        // (a part lies in one block: its first segment's middle says which)
        const a = part[0]!, b = part[1]!, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, k = `${Math.floor(x / BLOCK)}_${Math.floor(-z / BLOCK)}`;
        if (!out.has(k)) out.set(k, []);
        out.get(k)!.push(part);
    }
    return out;
}

/** `pts` cut at the 5 km block edges. */
function splitBlocks(pts: XZ[]): XZ[][] {
    const out: XZ[][] = [];
    let cur: XZ[] = [pts[0]!];
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, ts: number[] = [];
        const cross = (p: number, q: number) => {
            const lo = Math.min(p, q), hi = Math.max(p, q);
            for (let g = Math.ceil(lo / BLOCK) * BLOCK; g <= hi; g += BLOCK) if (q !== p) { const t = (g - p) / (q - p); if (t > 0 && t < 1) ts.push(t); }
        };
        cross(a[0], b[0]); cross(a[1], b[1]);
        ts.sort((p, q) => p - q);
        for (const t of ts) { const p: XZ = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; cur.push(p); out.push(cur); cur = [p]; }
        cur.push(b);
    }
    if (cur.length >= 2) out.push(cur);
    return out;
}

/** A line's file record. */
export function farRoad(r: RoadLine, pts: XZ[]): FarRoad {
    const p: number[] = [];
    for (const [x, z] of pts) p.push(Math.round(x * 10), Math.round(z * 10));
    const out: FarRoad = { k: r.kind, w: Math.round(r.width * 100) / 100, l: r.lanes, p };
    if (r.oneway) out.o = 1;
    if (gravel(r)) out.g = 1;
    if (r.bridge) out.b = 1;
    return out;
}

/** The stretches of a road not in `seen` yet (which gets them). Two towns' graphs, or two pieces of the region, can
 *  both have a way, cut at other junctions: one of them doesn't know the streets that meet it in the other. So
 *  it goes from point to point of the way, not by whole edges. */
export function unseen(r: RoadLine, seen: Set<string>): XZ[][] {
    const out: XZ[][] = [], at = (p: XZ) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    let cur: XZ[] | null = null;
    for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = at(r.pts[i]!), b = at(r.pts[i + 1]!), key = `${r.way}|${a < b ? `${a}|${b}` : `${b}|${a}`}`;
        if (seen.has(key)) { cur = null; continue; }
        seen.add(key);
        if (cur) cur.push(r.pts[i + 1]!);
        else out.push(cur = [r.pts[i]!, r.pts[i + 1]!]);
    }
    return out;
}

/** Every block's roads: the towns' graphs' roads (where the cars drive), then the region's of a way none of the towns'
 *  graphs has; outside the tiles, simplified, cut at the blocks, tunnels left out. Sorted for the same bytes every time. */
export function farRoads(towns: RoadLine[], region: RoadLine[], inTile: (tx: number, ty: number) => boolean): Map<string, FarRoad[]> {
    const out = new Map<string, FarRoad[]>();
    const seen = new Set<string>(), townWays = new Set(towns.map((r) => r.way));
    for (const r of [...towns, ...region.filter((q) => !townWays.has(q.way))]) {
        if (!drawn(r) || r.tunnel || r.pts.length < 2) continue;
        for (const run of unseen(r, seen)) for (const part of outsideTiles(run, inTile)) {
            for (const [k, parts] of byBlock(simplify(part))) for (const q of parts) {
                if (!out.has(k)) out.set(k, []);
                out.get(k)!.push(farRoad(r, q));
            }
        }
    }
    for (const list of out.values()) list.sort((a, b) => a.p[0]! - b.p[0]! || a.p[1]! - b.p[1]! || a.k.localeCompare(b.k) || a.p.length - b.p.length || a.p.join().localeCompare(b.p.join()));
    return out;
}
