// What to load and what to let go, for one level of detail on a square grid: the cells within its
// load ring (from where the player is and from where they will be in a few seconds), nearest first,
// those in front of the camera before those behind, at most `cap` of them held at once. Pure:
// TileStreamer.tsx runs it for the full tiles, the mid and far layers for theirs.

/** One level: its cells are `size` metres square; loaded within `load` m, dropped beyond `unload`. */
export type Level = {
    size: number;
    load: number;
    unload: number;
    /** at most this many loaded and coming at once */
    cap: number;
    /** at most this many started per plan */
    perPlan: number;
    /** seconds of the player's speed to look ahead (and to keep behind) */
    ahead: number;
};

/** Where the player is, how fast they go (m/s), and which way the camera looks (unit, x/z). */
export type Viewer = { x: number; z: number; vx: number; vz: number; fx: number; fz: number };

/** A cell's place on the level's grid: `cx` east, `cy` north (as tiles: z = -north). */
export type Cell = { cx: number; cy: number };

export type Plan = { load: string[]; drop: string[] };

/** How far (x, z) is from the cell's square (0 inside). Cell (cx, cy) covers x in [s·cx, s·(cx+1)),
 *  z in (−s·(cy+1), −s·cy]. */
export function distToCell(size: number, c: Cell, x: number, z: number): number {
    const minX = c.cx * size, maxX = minX + size, maxZ = -c.cy * size, minZ = maxZ - size;
    const dx = Math.max(minX - x, 0, x - maxX), dz = Math.max(minZ - z, 0, z - maxZ);
    return Math.hypot(dx, dz);
}

/** The cell (x, z) is in. */
export const cellAt = (size: number, x: number, z: number): Cell => ({ cx: Math.floor(x / size), cy: Math.floor(-z / size) });

/** How far ahead the viewer will be (the point they look ahead from). */
function aheadOf(l: Level, v: Viewer) {
    return { x: v.x + v.vx * l.ahead, z: v.z + v.vz * l.ahead };
}

/** A cell's distance for the level: the nearer of now and ahead. */
function reach(l: Level, v: Viewer, c: Cell) {
    const a = aheadOf(l, v);
    return Math.min(distToCell(l.size, c, v.x, v.z), distToCell(l.size, c, a.x, a.z));
}

/** Order among wanted cells: the one under the player first, then by distance, a cell behind the
 *  camera counted half a cell farther. */
function score(l: Level, v: Viewer, c: Cell, d: number) {
    if (d === 0) return -1;
    const mx = (c.cx + 0.5) * l.size - v.x, mz = -(c.cy + 0.5) * l.size - v.z;
    const len = Math.hypot(mx, mz) || 1;
    const facing = (mx * v.fx + mz * v.fz) / len;
    return d + (facing < -0.2 ? l.size * 0.5 : 0);
}

/**
 * The plan for one level. `id(c)` names a cell; `exists(id)` says whether there is anything to load
 * there; `held` are the cells loaded and on their way (ids → cells).
 */
export function planLevel(l: Level, v: Viewer, held: Map<string, Cell>, id: (c: Cell) => string, exists: (id: string) => boolean): Plan {
    const drop: string[] = [];
    const kept = new Map<string, { c: Cell; d: number }>();
    for (const [k, c] of held) {
        const d = reach(l, v, c);
        if (d > l.unload) drop.push(k); else kept.set(k, { c, d });
    }
    const a = aheadOf(l, v);
    const r = l.load / l.size;
    const lo = cellAt(l.size, Math.min(v.x, a.x) - l.load, Math.max(v.z, a.z) + l.load);
    const hi = cellAt(l.size, Math.max(v.x, a.x) + l.load, Math.min(v.z, a.z) - l.load);
    const want: { k: string; c: Cell; s: number; d: number }[] = [];
    if (Number.isFinite(r)) for (let cy = lo.cy; cy <= hi.cy; cy++) for (let cx = lo.cx; cx <= hi.cx; cx++) {
        const c = { cx, cy }, k = id(c);
        if (kept.has(k) || !exists(k)) continue;
        const d = reach(l, v, c);
        if (d <= l.load) want.push({ k, c, s: score(l, v, c, d), d });
    }
    want.sort((p, q) => p.s - q.s || (p.k < q.k ? -1 : 1));
    const load: string[] = [];
    for (const w of want) {
        if (load.length >= l.perPlan) break;
        if (kept.size + load.length >= l.cap) {
            // full: let the farthest go if it is farther than this one and outside the load ring
            let far: string | null = null, fd = -1;
            for (const [k, e] of kept) if (e.d > l.load && e.d > w.d && e.d > fd) { far = k; fd = e.d; }
            if (far == null) break;
            kept.delete(far);
            drop.push(far);
        }
        load.push(w.k);
    }
    return { load, drop };
}
