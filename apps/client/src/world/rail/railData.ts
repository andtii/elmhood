// The railway track graph from town/rail.gen.json (tools/pipeline/src/rail.ts): edges are
// pieces of one track between switches / ends, pts = [x, y, z] with y = top of rail.
// Shared by the track renderer (trackMesh.ts) and the train simulation (../../trains/).
import railJson from '../../../../../town/rail.gen.json' with { type: 'json' };

export type P3 = [number, number, number];
export type RailNode = { id: string; x: number; y: number; z: number; kind?: string; ref?: string };
export type RailEdge = {
    id: string; way: string; from: string; to: string; kind: string; track?: string;
    electrified: boolean; maxspeed?: number; line?: string; len: number; pts: P3[];
};
export type RailStop = { platform: string; tracks: string[]; a: [number, number]; b: [number, number] };
export type RailPortal = { node: string; side: 'N' | 'S'; edge: string };
export type RailData = { nodes: RailNode[]; edges: RailEdge[]; stops: RailStop[]; portals: RailPortal[] };

export const rail = railJson as unknown as RailData;
export const nodeById = new Map(rail.nodes.map((n) => [n.id, n]));
export const edgeById = new Map(rail.edges.map((e) => [e.id, e]));

/** Lower = more important: main line tracks win where tracks overlap (switches). */
export function rank(e: RailEdge): number {
    return e.kind === 'main' ? 0 : e.kind === 'crossover' ? 2 : 1;
}

// ---- nearest track queries (hash grid of centreline segments), per graph ----
type Seg = { e: RailEdge; ax: number; az: number; bx: number; bz: number };
const CELL = 24;
const grids = new WeakMap<RailData, Map<number, Seg[]>>();
/** A cell's key: a number, not a string (one is looked up per sleeper, trackMesh.ts). */
const cellKey = (x: number, z: number) => x * 65536 + z;
function segGrid(data: RailData) {
    let grid = grids.get(data);
    if (grid) return grid;
    grid = new Map();
    for (const e of data.edges) for (let i = 0; i + 1 < e.pts.length; i++) {
        const a = e.pts[i], b = e.pts[i + 1];
        const s: Seg = { e, ax: a[0], az: a[2], bx: b[0], bz: b[2] };
        const x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
        const z0 = Math.floor(Math.min(a[2], b[2]) / CELL), z1 = Math.floor(Math.max(a[2], b[2]) / CELL);
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
            const k = cellKey(x, z);
            const l = grid.get(k);
            if (l) l.push(s); else grid.set(k, [s]);
        }
    }
    grids.set(data, grid);
    return grid;
}

export type Near = { e: RailEdge; d: number; x: number; z: number };

/** Nearest track centreline within `max` metres, optionally skipping some edges; on Älmhult's
 *  graph, or on `data` (a town of the region's, world/rail/towns.ts). */
export function nearestTrack(x: number, z: number, max: number, skip?: (e: RailEdge) => boolean, data: RailData = rail): Near | null {
    const g = segGrid(data);
    let best: Near | null = null;
    // squared, a hair more: most segments are farther off, and cost no more than this comparison
    let far = max * max * (1 + 1e-9);
    // only the cells within `max`: mostly one, seldom four
    const x1 = Math.floor((x + max) / CELL), z0 = Math.floor((z - max) / CELL), z1 = Math.floor((z + max) / CELL);
    for (let i = Math.floor((x - max) / CELL); i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const list = g.get(cellKey(i, j));
        if (list) for (const s of list) {
            const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1;
            const u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L));
            const qx = s.ax + u * dx, qz = s.az + u * dz, ox = x - qx, oz = z - qz;
            if (ox * ox + oz * oz > far || skip?.(s.e)) continue;
            const d = Math.hypot(ox, oz);
            if (d <= max && (!best || d < best.d)) { best = { e: s.e, d, x: qx, z: qz }; far = d * d * (1 + 1e-9); }
        }
    }
    return best;
}

export type Line = { pts: P3[]; cum: number[]; len: number };

export function line(pts: P3[]): Line {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    return { pts, cum, len: cum[cum.length - 1] ?? 0 };
}

/** Point and unit tangent (x, z) at chainage s (clamped to the line). */
export function at(l: Line, s: number, out: { x: number; y: number; z: number; tx: number; tz: number; i: number }, hint = 0) {
    const { pts, cum } = l;
    let i = Math.max(0, Math.min(hint, pts.length - 2));
    if (s < cum[i]) i = 0;
    while (i < pts.length - 2 && cum[i + 1] < s) i++;
    const a = pts[i], b = pts[i + 1] ?? pts[i];
    const L = cum[i + 1] - cum[i] || 1;
    const f = Math.max(0, Math.min(1, (s - cum[i]) / L));
    out.x = a[0] + (b[0] - a[0]) * f;
    out.y = a[1] + (b[1] - a[1]) * f;
    out.z = a[2] + (b[2] - a[2]) * f;
    const dx = b[0] - a[0], dz = b[2] - a[2], dl = Math.hypot(dx, dz) || 1;
    out.tx = dx / dl; out.tz = dz / dl;
    out.i = i;
    return out;
}

/** Chainage of the point on the line nearest to (x, z), and its distance. */
export function project(l: Line, x: number, z: number): { s: number; d: number } {
    let best = { s: 0, d: Infinity };
    for (let i = 0; i + 1 < l.pts.length; i++) {
        const a = l.pts[i], b = l.pts[i + 1];
        const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2));
        const d = Math.hypot(x - a[0] - u * dx, z - a[2] - u * dz);
        if (d < best.d) best = { s: l.cum[i] + u * Math.sqrt(L2), d };
    }
    return best;
}

/** Edge points in travel order. */
export function edgePts(e: RailEdge, forward: boolean): P3[] {
    return forward ? e.pts : e.pts.slice().reverse();
}
