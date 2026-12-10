// Where the browser check (browser-check.ts) walks into things: a mapped town tree, a street lamp
// and a building wall in the station tile, each with a clear, level 3 m run up to it. Picked
// from tile.gen.json by a fixed rule (nearest to the station square first, eight directions in a
// fixed order), so every run walks the same lines; when the tile changes, the pick follows it.
// Pure (no I/O), tested in browser-targets.test.ts.

export type XZ = [number, number];
type Grid = { step: number; n: number; origin: XZ; heights: number[] };
export type TileLike = {
    terrain: Grid[];
    trees: [number, number, number, string?][];
    props: { kind: string; p: XZ }[];
    buildings: { id: string; footprint: XZ[]; holes?: XZ[][] }[];
    barriers?: { pts: XZ[] }[];
    rails?: { pts: XZ[] }[];
    /** the tile's ways; those with lanes carry cars */
    roads?: { pts: XZ[]; width: number; lanes?: number }[];
};

/** One run: start at `from` facing `yaw` (the game's yaw: forward is (-sin, -cos)) and walk
 *  straight at `at`. `what` names it in messages; `building` is the wall's building id. */
export type Run = { what: string; at: XZ; from: XZ; yaw: number; building?: string };

/** How far from the target the run starts (m). */
export const RUN_LENGTH = 3;
/** Nothing else within this distance of the run's line (m): the player capsule is 0.3 m. */
const CLEAR = 1.2;
/** At most this much height difference over the run (m), so the ground doesn't stop the player. */
const LEVEL = 0.5;
/** A run keeps this far (m) outside a carriageway's edge: the check runs at full rush hour, and a
 *  car that meets a player standing in its lane stops, waits and nudges past (AGENTS.md section 14),
 *  which moved a waiting player and left the next one pinned. */
export const OFF_ROAD = 1.5;

export function sampleGrid(g: Grid, x: number, z: number): number {
    const fx = Math.min(Math.max((x - g.origin[0]) / g.step, 0), g.n - 1.0001);
    const fz = Math.min(Math.max((z - g.origin[1]) / g.step, 0), g.n - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const h = g.heights, n = g.n;
    const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
    return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
}

/** Distance from p to the segment a–b. */
export function segDist(p: XZ, a: XZ, b: XZ): number {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}

/** Do segments a–b and c–d cross? */
function crosses(a: XZ, b: XZ, c: XZ, d: XZ): boolean {
    const o = (p: XZ, q: XZ, r: XZ) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

/** Shortest distance between segments a–b and c–d. */
function segSeg(a: XZ, b: XZ, c: XZ, d: XZ): number {
    if (crosses(a, b, c, d)) return 0;
    return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

export function inside(ring: XZ[], x: number, z: number): boolean {
    let r = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i], [xj, zj] = ring[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) r = !r;
    }
    return r;
}

/** Distance from (x, z) to the nearest wall of a footprint (0 inside it). */
export function wallDist(b: { footprint: XZ[]; holes?: XZ[][] }, x: number, z: number): number {
    if (inside(b.footprint, x, z) && !(b.holes ?? []).some((h) => inside(h, x, z))) return 0;
    let d = Infinity;
    for (const ring of [b.footprint, ...(b.holes ?? [])])
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segDist([x, z], ring[j], ring[i]));
    return d;
}

/** The game's yaw for walking from `a` to `b` (forward is (-sin yaw, -cos yaw)). */
export const yawTo = (a: XZ, b: XZ) => Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));

const DIRS: XZ[] = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);

/** Is the line from `from` to `to` clear of every collider-making thing except `skip`? */
function clear(t: TileLike, from: XZ, to: XZ, skip: { tree?: number; prop?: number; building?: string }): boolean {
    for (let i = 0; i < t.trees.length; i++) if (i !== skip.tree && segDist([t.trees[i][0], t.trees[i][1]], from, to) < CLEAR) return false;
    for (let i = 0; i < t.props.length; i++) if (i !== skip.prop && segDist(t.props[i].p, from, to) < CLEAR) return false;
    for (const b of t.buildings) {
        if (b.id === skip.building) continue;
        for (const ring of [b.footprint, ...(b.holes ?? [])])
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (segSeg(from, to, ring[j], ring[i]) < CLEAR) return false;
        if (inside(b.footprint, from[0], from[1])) return false;
    }
    for (const line of [...(t.barriers ?? []), ...(t.rails ?? [])])
        for (let i = 1; i < line.pts.length; i++) if (segSeg(from, to, line.pts[i - 1], line.pts[i]) < CLEAR + 1) return false;
    for (const r of t.roads ?? []) {
        if (!(r.lanes && r.lanes > 0)) continue;
        for (let i = 1; i < r.pts.length; i++) if (segSeg(from, to, r.pts[i - 1], r.pts[i]) < r.width / 2 + OFF_ROAD) return false;
    }
    const g = t.terrain[0];
    const h0 = sampleGrid(g, from[0], from[1]);
    for (let k = 1; k <= 6; k++) {
        const u = k / 6;
        if (Math.abs(sampleGrid(g, from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u) - h0) > LEVEL) return false;
    }
    return true;
}

/** A run at a point obstacle (a tree or a lamp): the first of `points` (nearest `near` first)
 *  with one of the eight directions clear. */
function pointRun(t: TileLike, what: string, points: { at: XZ; skip: { tree?: number; prop?: number } }[], near: XZ): Run | null {
    const sorted = [...points].sort((p, q) => Math.hypot(p.at[0] - near[0], p.at[1] - near[1]) - Math.hypot(q.at[0] - near[0], q.at[1] - near[1]));
    for (const { at, skip } of sorted)
        for (const d of DIRS) {
            const from: XZ = [at[0] - d[0] * RUN_LENGTH, at[1] - d[1] * RUN_LENGTH];
            // the line stops short of the target itself (it is the one thing in the way)
            const stop: XZ = [at[0] - d[0] * 0.9, at[1] - d[1] * 0.9];
            if (clear(t, from, stop, skip) && clear(t, at, at, skip)) return { what, at, from, yaw: yawTo(from, at) };
        }
    return null;
}

/** A run straight at the middle of a building wall at least 6 m long, from outside. */
function wallRun(t: TileLike, near: XZ): Run | null {
    const walls: { b: string; mid: XZ; out: XZ; d: number }[] = [];
    for (const b of t.buildings) {
        const ring = b.footprint;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, az] = ring[j], [bx, bz] = ring[i];
            const len = Math.hypot(bx - ax, bz - az);
            if (len < 6) continue;
            const mid: XZ = [(ax + bx) / 2, (az + bz) / 2];
            // the normal that points out of the footprint
            let out: XZ = [(bz - az) / len, -(bx - ax) / len];
            if (inside(ring, mid[0] + out[0] * 0.2, mid[1] + out[1] * 0.2)) out = [-out[0], -out[1]];
            walls.push({ b: b.id, mid, out, d: Math.hypot(mid[0] - near[0], mid[1] - near[1]) });
        }
    }
    walls.sort((p, q) => p.d - q.d);
    for (const w of walls) {
        const from: XZ = [w.mid[0] + w.out[0] * RUN_LENGTH, w.mid[1] + w.out[1] * RUN_LENGTH];
        const stop: XZ = [w.mid[0] + w.out[0] * 0.5, w.mid[1] + w.out[1] * 0.5];
        if (!clear(t, from, stop, { building: w.b })) continue;
        // and no other building closer to the start than this wall
        if (t.buildings.some((b) => b.id !== w.b && wallDist(b, from[0], from[1]) < RUN_LENGTH + CLEAR)) continue;
        return { what: `the wall of building ${w.b}`, at: w.mid, from, yaw: yawTo(from, w.mid), building: w.b };
    }
    return null;
}

/** A spot `dist` m from `at` with a clear, level line to it (the first of eight directions), facing it. */
export function standBy(t: TileLike, at: XZ, dist: number): Run | null {
    for (const d of DIRS) {
        const from: XZ = [at[0] - d[0] * dist, at[1] - d[1] * dist];
        if (clear(t, from, [at[0] - d[0] * 0.3, at[1] - d[1] * 0.3], {})) return { what: '', at, from, yaw: yawTo(from, at) };
    }
    return null;
}

/** For riding a bicycle: a stand (`at`) with `length` m clear straight ahead of somebody who stands
 *  `back` m from it (`from`) with it behind them, the one nearest `near`; `out`: 1 m short of the end. */
export function bikeRun(t: TileLike, near: XZ, length = 22, back = 1.5): (Run & { out: XZ }) | null {
    const stands = t.props.map((p, i) => ({ at: p.p, i, kind: p.kind })).filter((s) => s.kind === 'bicycle_parking')
        .sort((p, q) => Math.hypot(p.at[0] - near[0], p.at[1] - near[1]) - Math.hypot(q.at[0] - near[0], q.at[1] - near[1]));
    for (const s of stands)
        for (const d of DIRS) {
            const p = (l: number): XZ => [s.at[0] + d[0] * l, s.at[1] + d[1] * l];
            if (clear(t, p(back), p(back + length), { prop: s.i })) return { what: `the bicycle stand at ${s.at[0].toFixed(1)}, ${s.at[1].toFixed(1)}`, at: s.at, from: p(back), yaw: yawTo(s.at, p(1)), out: p(back + length - 1) };
        }
    return null;
}

/** The id of the tile (x, z) is in, e.g. "+0_-1" (AGENTS.md, coordinates). */
export function tileIdAt(x: number, z: number): string {
    const s = (n: number) => (n >= 0 ? `+${n}` : String(n));
    return `${s(Math.floor(x / 250))}_${s(Math.floor(-z / 250))}`;
}

/** The three runs of the check, nearest `near` (the station square) first. Null entries: none found. */
export function pickRuns(t: TileLike, near: XZ): { tree: Run | null; lamp: Run | null; wall: Run | null } {
    const trees = t.trees.map((q, i) => ({ q, i })).filter(({ q }) => (q[3] ?? 'g')[0] === 't')
        .map(({ q, i }) => ({ at: [q[0], q[1]] as XZ, skip: { tree: i } }));
    const lamps = t.props.map((p, i) => ({ p, i })).filter(({ p }) => p.kind === 'lamp')
        .map(({ p, i }) => ({ at: p.p, skip: { prop: i } }));
    const tree = pointRun(t, 'a town tree', trees, near);
    const lamp = pointRun(t, 'a street lamp', lamps, near);
    return {
        tree: tree && { ...tree, what: `the town tree at ${tree.at[0].toFixed(1)}, ${tree.at[1].toFixed(1)}` },
        lamp: lamp && { ...lamp, what: `the street lamp at ${lamp.at[0].toFixed(1)}, ${lamp.at[1].toFixed(1)}` },
        wall: wallRun(t, near),
    };
}
