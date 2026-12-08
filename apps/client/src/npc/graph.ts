// The walking network for villagers: footways, paths, pedestrian streets and quiet streets of one
// tile, joined where their points meet. Built from tile.gen.json, so it is the same on every
// client. Places to go (POIs) hang off the network: benches, shop doors, the platform, play
// areas and "home" corners where people come and go.
import type { GenTile } from '@elmhood/town-kit';

export type XZ = [number, number];
export type PoiKind = 'bench' | 'shop' | 'platform' | 'play' | 'home' | 'stroll';
export type Poi = {
    kind: PoiKind;
    node: number;        // where it joins the network
    p: XZ;               // where to stand or sit
    yaw: number;         // which way to face there (rotation.y sense: forward is -z at 0)
};
export type Graph = {
    pts: XZ[];
    edges: { to: number; len: number; cost: number; off: number }[][];
    pois: Poi[];
};

/** Kinds people walk along, and how much they like them (cost per metre). */
const WALK: Record<string, number> = {
    footway: 1, pedestrian: 1, path: 1.1, living_street: 1.1, residential: 1.3, service: 1.5, tertiary: 1.8,
};
/** Sideways from the way's centre line (right-hand side), metres: pavements on streets. */
const sideOf = (kind: string, width: number) => (kind === 'footway' || kind === 'path' || kind === 'pedestrian' ? 0.35 : Math.max(0.5, width / 2 - 0.9));

const key = ([x, z]: XZ) => `${Math.round(x * 2)},${Math.round(z * 2)}`;

/** Facing from a to b in rotation.y sense (figures look down -z at yaw 0). */
export const yawTo = (a: XZ, b: XZ) => Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));

function inside([x, z]: XZ, f: XZ[]) {
    let c = false;
    for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
        if ((f[i][1] > z) !== (f[j][1] > z) && x < ((f[j][0] - f[i][0]) * (z - f[i][1])) / (f[j][1] - f[i][1]) + f[i][0]) c = !c;
    }
    return c;
}
function cross(a: XZ, b: XZ, c: XZ, d: XZ) {
    const o = (p: XZ, q: XZ, r: XZ) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return (o(c, d, a) > 0) !== (o(c, d, b) > 0) && (o(a, b, c) > 0) !== (o(a, b, d) > 0);
}

export function buildGraph(t: GenTile): Graph {
    const index = new Map<string, number>();
    const pts: XZ[] = [];
    const edges: Graph['edges'] = [];
    const node = (p: XZ) => {
        const k = key(p);
        let i = index.get(k);
        if (i === undefined) { i = pts.length; index.set(k, i); pts.push([p[0], p[1]]); edges.push([]); }
        return i;
    };
    for (const r of t.roads) {
        const w = WALK[r.kind];
        if (!w || r.bridge || r.tunnel || (r.layer ?? 0) !== 0) continue;
        const off = sideOf(r.kind, r.width);
        for (let i = 1; i < r.pts.length; i++) {
            const a = node(r.pts[i - 1]), b = node(r.pts[i]);
            if (a === b) continue;
            const len = Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]);
            edges[a].push({ to: b, len, cost: len * w, off });
            edges[b].push({ to: a, len, cost: len * w, off });
        }
    }
    // keep the largest connected part, so every place can be walked to from every other
    const comp = new Int32Array(pts.length).fill(-1);
    let best = -1, bestN = 0;
    for (let s = 0, c = 0; s < pts.length; s++) {
        if (comp[s] >= 0) continue;
        let n = 0; const st = [s]; comp[s] = c;
        while (st.length) { const v = st.pop()!; n++; for (const e of edges[v]) if (comp[e.to] < 0) { comp[e.to] = c; st.push(e.to); } }
        if (n > bestN) { bestN = n; best = c; }
        c++;
    }
    const remap = new Int32Array(pts.length).fill(-1);
    const P: XZ[] = [], E: Graph['edges'] = [];
    for (let i = 0; i < pts.length; i++) if (comp[i] === best) { remap[i] = P.length; P.push(pts[i]); }
    for (let i = 0; i < pts.length; i++) if (remap[i] >= 0) E.push(edges[i].map((e) => ({ ...e, to: remap[e.to] })));
    const g: Graph = { pts: P, edges: E, pois: [] };
    g.pois = findPois(t, g);
    return g;
}

/** Nearest node within `max` metres whose straight line to p crosses no building wall. */
function snap(t: GenTile, g: Graph, p: XZ, max: number) {
    let bi = -1, bd = max;
    for (let i = 0; i < g.pts.length; i++) {
        const d = Math.hypot(g.pts[i][0] - p[0], g.pts[i][1] - p[1]);
        if (d < bd && clearLine(t, g.pts[i], p)) { bd = d; bi = i; }
    }
    return bi;
}
function clearLine(t: GenTile, a: XZ, b: XZ) {
    for (const bl of t.buildings) {
        const o = bl.obb, r = Math.max(o.len, o.wid);
        if (Math.abs(o.cx - (a[0] + b[0]) / 2) > r + Math.hypot(a[0] - b[0], a[1] - b[1]) || Math.abs(o.cz - (a[1] + b[1]) / 2) > r + Math.hypot(a[0] - b[0], a[1] - b[1])) continue;
        const f = bl.footprint;
        if (inside(b, f) || inside(a, f)) return false;
        for (let i = 0, j = f.length - 1; i < f.length; j = i++) if (cross(a, b, f[j], f[i])) return false;
    }
    return true;
}

function findPois(t: GenTile, g: Graph): Poi[] {
    const pois: Poi[] = [];
    if (!g.pts.length) return pois;
    for (const p of t.props) {
        if (p.kind !== 'bench') continue;
        const n = snap(t, g, p.p, 12);
        // sit facing the way the bench is drawn (world/props: seat front towards +z turned by a)
        const a = p.a ?? 0;
        if (n >= 0) pois.push({ kind: 'bench', node: n, p: [p.p[0] + Math.sin(a) * 0.06, p.p[1] + Math.cos(a) * 0.06], yaw: a + Math.PI });
    }
    for (const b of t.buildings) {
        const shop = b.kind === 'retail' || b.kind === 'commercial' || b.kind === 'train_station' || b.kind === 'civic';
        if (!shop) continue;
        // the door: the footprint corner-to-corner midpoint nearest the network, a step outside
        let best: { d: number; n: number; p: XZ } | null = null;
        const f = b.footprint;
        for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
            const m: XZ = [(f[i][0] + f[j][0]) / 2, (f[i][1] + f[j][1]) / 2];
            const cx = b.obb.cx, cz = b.obb.cz, l = Math.hypot(m[0] - cx, m[1] - cz) || 1;
            const out: XZ = [m[0] + ((m[0] - cx) / l) * 1.2, m[1] + ((m[1] - cz) / l) * 1.2];
            const n = snap(t, g, out, 25);
            if (n < 0) continue;
            const d = Math.hypot(g.pts[n][0] - out[0], g.pts[n][1] - out[1]);
            if (!best || d < best.d) best = { d, n, p: out };
        }
        if (best) pois.push({ kind: b.kind === 'train_station' ? 'platform' : 'shop', node: best.n, p: best.p, yaw: yawTo(best.p, [b.obb.cx, b.obb.cz]) });
    }
    for (const a of t.areas) {
        if (a.kind !== 'platform' && a.kind !== 'pitch' && a.kind !== 'playground') continue;
        // a few standing spots on it, each with a clear line to the network
        let cx = 0, cz = 0; for (const [x, z] of a.ring) { cx += x; cz += z; } cx /= a.ring.length; cz /= a.ring.length;
        const spots: XZ[] = [[cx, cz], ...a.ring.filter((_, i) => i % 3 === 0).map(([x, z]): XZ => [x + (cx - x) * 0.4, z + (cz - z) * 0.4])];
        for (const s of spots) {
            if (!inside(s, a.ring)) continue;
            const n = snap(t, g, s, 30);
            if (n >= 0) pois.push({ kind: a.kind === 'platform' ? 'platform' : 'play', node: n, p: s, yaw: yawTo(g.pts[n], s) });
        }
    }
    // homes: dead ends of the network, where people come from and go to
    for (let i = 0; i < g.pts.length; i++) if (g.edges[i].length === 1) pois.push({ kind: 'home', node: i, p: g.pts[i], yaw: 0 });
    // somewhere to stop on a walk: every eighth junction
    for (let i = 0; i < g.pts.length; i += 8) if (g.edges[i].length >= 3) pois.push({ kind: 'stroll', node: i, p: g.pts[i], yaw: 0 });
    return pois;
}

/** Cheapest route between two nodes as a list of node ids (Dijkstra; the network is small). */
export function route(g: Graph, from: number, to: number): number[] {
    const n = g.pts.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[from] = 0;
    for (;;) {
        let u = -1, du = Infinity;
        for (let i = 0; i < n; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
        if (u < 0 || u === to) break;
        done[u] = 1;
        for (const e of g.edges[u]) if (du + e.cost < dist[e.to]) { dist[e.to] = du + e.cost; prev[e.to] = u; }
    }
    if (!Number.isFinite(dist[to])) return [from];
    const path = [to];
    while (path[path.length - 1] !== from) path.push(prev[path[path.length - 1]]);
    return path.reverse();
}
