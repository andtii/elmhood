// Builds the townsfolk's cycling network (docs/design/townsfolk.md): the middle of every street and
// cycle path, and how far to the right of it one rides. Same shape as the walking network
// (walknet.ts), without places: whoever cycles gets on at the nearest street.
import { Cells, dist, length, ringDist, trim, type NetTile, type Roads, type RoadsEdge, type XZ } from './walknet.ts';
import { nearestOnSeg } from '../../packages/protocol/src/segment.ts';
import { tunnelEdge } from '../../packages/protocol/src/tunnel.ts';
import type { NetJson } from '../../packages/walk/src/net.ts';

/** Cost of a metre; not here: not for cycling. */
const COST: Record<string, number> = {
    cycleway: 1, path: 1.05, footway: 1.3, pedestrian: 1.3, living_street: 1, residential: 1, service: 1.15, track: 1.3, road: 1.1, unclassified: 1.1, tertiary: 1.25, tertiary_link: 1.25, secondary: 1.8, secondary_link: 1.8,
};
/** Who gives way to whom where ways meet: the smaller to the bigger. */
const RANK: Record<string, number> = { secondary: 4, secondary_link: 3, tertiary: 3, tertiary_link: 2, primary: 5, primary_link: 4, unclassified: 2, residential: 1, road: 1, living_street: 0.5 };
/** Cycling reaches this far beyond the last building (m). */
const COUNTRY = 250;
/** How far from a crossing with a bigger street one looks for cars (m). */
const STUB = 6;

export function buildRideNet(roads: Roads, tiles: NetTile[]): NetJson {
    const houses = new Cells<XZ>(), walls = new Cells<{ ring: XZ[] }>();
    const heights = new Map<string, { p: XZ; h: number }[]>();
    for (const t of tiles) {
        for (const b of t.buildings) {
            const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
            houses.add(b.footprint[0], xs[0], zs[0], xs[0], zs[0]);
            if (b.kind !== 'roof' && b.kind !== 'carport') walls.add({ ring: b.footprint }, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
        }
        for (const r of t.roads) if (r.h) {
            const l = heights.get(r.edge) ?? [];
            r.pts.forEach((p, i) => l.push({ p, h: r.h![i] ?? r.h![r.h!.length - 1] }));
            heights.set(r.edge, l);
        }
    }
    const yAt = (id: string, p: XZ): number | null => {
        const g = heights.get(id);
        if (!g) return null;
        let best = Infinity, y = 0;
        for (let i = 0; i + 1 < g.length; i++) {
            if (dist(g[i].p, g[i + 1].p) > 30) continue;
            const pr = nearestOnSeg(p[0], p[1], g[i].p, g[i + 1].p);
            if (pr.d < best) { best = pr.d; y = g[i].h + (g[i + 1].h - g[i].h) * pr.t; }
        }
        return best < 3 ? y : null;
    };

    type Line = { e: RoadsEdge; pts: XZ[]; car: boolean };
    const use: Line[] = [], top = new Map<string, { most: number; least: number; n: number }>();
    for (const e of roads.edges) {
        const rank = RANK[e.kind];
        // what meets at each node: also the big roads nobody cycles on
        if (rank !== undefined) for (const n of [e.from, e.to]) {
            const t = top.get(n);
            if (t) { t.most = Math.max(t.most, rank); t.least = Math.min(t.least, rank); t.n++; } else top.set(n, { most: rank, least: rank, n: 1 });
        }
        if (!COST[e.kind] || length(e.pts) < 0.3) continue;
        // under the railway one rides on the path beside the street
        if (tunnelEdge(e.id) === 'road') continue;
        // bridges and underpasses need their heights
        if (!heights.has(e.id) && (e.tunnel || e.bridge || (e.layer ?? 0) !== 0)) continue;
        const mid = e.pts[Math.floor(e.pts.length / 2)];
        if (!houses.near(mid, mid, COUNTRY).size) continue;
        // only where a bicycle fits between the houses
        let fits = true;
        for (let i = 0; fits && i + 1 < e.pts.length; i++) for (const w of walls.near(e.pts[i], e.pts[i + 1], 1)) if (ringDist(e.pts[i], e.pts[i + 1], w.ring) < (rank === undefined ? 0.8 : 0.3)) { fits = false; break; }
        if (fits) use.push({ e, pts: e.pts, car: rank !== undefined });
    }

    const net: NetJson = { v: [], lift: [], y: [], e: [], kinds: [], places: [] };
    const verts: { x: number; z: number; lift: number; y: number | null }[] = [], edges: [number, number, number][] = [], kinds = new Map<string, number>();
    const vert = (p: XZ, lift: number, y: number | null) => verts.push({ x: Math.round(p[0] * 100), z: Math.round(p[1] * 100), lift, y }) - 1;
    const at = new Map<string, number>(), nodes = new Map(roads.nodes.map((n) => [n.id, n]));
    for (const { e, pts, car } of use) {
        const drive = car || e.drivable, lift = drive ? 6 : 3;
        const right = drive ? Math.max(0.3, e.width / 2 - 0.45) : Math.min(0.6, e.width / 4);
        const yields = (id: string) => {
            const t = top.get(id);
            if (!t || t.n < 2) return false;
            const own = RANK[e.kind];
            if (own === undefined) return true; // a path that meets a street
            return own < t.most || (t.n > 2 && t.most === t.least);
        };
        const node = (id: string, p: XZ) => {
            let v = at.get(id);
            const n = nodes.get(id);
            if (v === undefined) at.set(id, v = vert(n ? [n.x, n.z] : p, lift, yAt(e.id, p)));
            else if (verts[v].y === null) verts[v].y = yAt(e.id, p);
            return v;
        };
        // straight stretches need no points of their own
        const line: XZ[] = [pts[0]];
        for (let i = 1; i + 1 < pts.length; i++) if (heights.has(e.id) || nearestOnSeg(...pts[i], line[line.length - 1], pts[i + 1]).d > 0.15 || dist(pts[i], line[line.length - 1]) > 60) line.push(pts[i]);
        line.push(pts[pts.length - 1]);
        const L = length(line), a = yields(e.from) && L > STUB * 2.5 ? STUB : 0, b = yields(e.to) && L > STUB * 2.5 ? STUB : 0;
        const mid = trim(line, a, b);
        const ids = mid.map((p, i) => (i === 0 && !a ? node(e.from, p) : i === mid.length - 1 && !b ? node(e.to, p) : vert(p, lift, yAt(e.id, p))));
        // flag 4: looks for cars going from a to b; 2: only from a to b
        const link = (i: number, j: number, look: boolean) => {
            if (i === j) return;
            const key = [Math.round(COST[e.kind] * 100), 0, (e.oneway || e.roundabout ? 2 : 0) + (look ? 4 : 0), Math.round(right * 100)].join();
            let k = kinds.get(key);
            if (k === undefined) { kinds.set(key, k = kinds.size); net.kinds.push(key.split(',').map(Number) as [number, number, number, number]); }
            edges.push([i, j, k]);
        };
        for (let i = 0; i + 1 < ids.length; i++) link(ids[i], ids[i + 1], false);
        const oneway = e.oneway || e.roundabout;
        if (a) { if (oneway) link(node(e.from, pts[0]), ids[0], false); else link(ids[0], node(e.from, pts[0]), true); }
        if (b) link(ids[ids.length - 1], node(e.to, pts[pts.length - 1]), true);
    }

    // the largest part that hangs together, numbered afresh
    const root = verts.map((_, i) => i);
    const find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
    for (const [i, j] of edges) root[find(i)] = find(j);
    const size = new Map<number, number>();
    for (const [i] of edges) size.set(find(i), (size.get(find(i)) ?? 0) + 1);
    const best = [...size].sort((p, q) => q[1] - p[1])[0]?.[0];
    const id = new Map<number, number>();
    let px = 0, pz = 0, pa = 0;
    const num = (i: number) => {
        let n = id.get(i);
        if (n === undefined) {
            id.set(i, n = id.size);
            const v = verts[i];
            net.v.push(v.x - px, v.z - pz); px = v.x; pz = v.z;
            net.lift.push(v.lift);
            if (v.y !== null) net.y.push([n, Math.round(v.y * 100)]);
        }
        return n;
    };
    for (const [i, j, k] of edges) {
        if (find(i) !== best) continue;
        const a = num(i), b = num(j);
        net.e.push(a - pa, b - a, k);
        pa = a;
    }
    return net;
}
