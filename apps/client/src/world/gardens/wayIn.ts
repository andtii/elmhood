// The way to a garden's trampoline (trampoline/): the walk from the street to it that goes through the fewest of the
// gardens' own hedges and fences, found on a grid as wide as somebody on foot. plan.ts opens a gap where it goes
// through one, and leaves the trampoline out when no walk gets there. Pure.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import { TRACK_CLEAR, type Site } from '../site.ts';
import { SOLID } from './models.ts';
import type { Garden, GardenFence, Thing } from './plan.ts';

/** The grid (m), how wide a body is with some room (its radius, m), and how far off the street may be (m). */
const CELL = 0.3, BODY = 0.36, FAR = 45;
/** Half a trampoline and a body beside it (m). */
export const BESIDE = 1.3 + BODY;

/** Half a barrier's thickness as barrierGeo.ts makes it solid (m). */
const thick = (kind: string, h: number) => (kind === 'hedge' ? Math.min(0.6, 0.3 + h * 0.15) : kind === 'fence' ? 0.08 : 0.2);

/** Whether (x, z) is within `r` of the box a thing is solid as. */
function atThing(t: Thing, x: number, z: number, r: number) {
    const box = SOLID[t.kind];
    if (!box) return t.kind === 'tree' && (t.x - x) ** 2 + (t.z - z) ** 2 < (0.2 + r) ** 2;
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = x - t.x, dz = z - t.z;
    return Math.abs(dx * c - dz * s) < box[0] + r && Math.abs(dx * s + dz * c) < box[2] + r;
}

/** Where the walk from the street to the trampoline at (x0, z0) goes through the gardens' hedges and fences (none:
 *  it is open all the way), or null when there is none. */
export function wayIn(site: Site, bounds: GenTile['bounds'], gardens: readonly Garden[], x0: number, z0: number): XZ[] | null {
    const near = site.near(x0, z0, FAR + 2), by = (x: number, z: number) => Math.hypot(x - x0, z - z0) < FAR + 4;
    const things = gardens.flatMap((g) => g.things.filter((t) => by(t.x, t.z) && !(t.x === x0 && t.z === z0)));
    const fences = gardens.flatMap((g) => g.fences.filter((f) => distToLine([x0, z0], f.pts) < FAR));
    const n = Math.ceil(FAR / CELL), w = 2 * n + 1, at = (i: number): XZ => [x0 + (i % w - n) * CELL, z0 + (Math.floor(i / w) - n) * CELL];
    // 0 free, 1 in a hedge or a fence that could be opened, 2 closed: each thing marks the cells it covers
    const kind = new Int8Array(w * w), street = new Int8Array(w * w);
    const lo = (v: number) => Math.max(0, Math.ceil(v / CELL) + n), hi = (v: number) => Math.min(w - 1, Math.floor(v / CELL) + n);
    /** What is within `r` of the stretch a–b: row by row, only the cells beside it. (Many cells: no calls in here.) */
    const stretch = (a: XZ, b: XZ, r: number, k: 1 | 2, to: Int8Array) => {
        const ax = a[0] - x0, az = a[1] - z0, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        for (let j = lo(Math.min(az, az + dz) - r), je = hi(Math.max(az, az + dz) + r); j <= je; j++) {
            const z = (j - n) * CELL - az;
            let t0 = 0, t1 = 1;
            if (Math.abs(dz) > 1e-6) { const p = (z - r) / dz, q = (z + r) / dz; t0 = Math.max(0, Math.min(p, q)); t1 = Math.min(1, Math.max(p, q)); }
            for (let i = lo(ax + Math.min(t0 * dx, t1 * dx) - r), ie = hi(ax + Math.max(t0 * dx, t1 * dx) + r); i <= ie; i++) {
                const c = j * w + i;
                if (to[c]! >= k) continue;
                const x = (i - n) * CELL - ax, t = l2 ? Math.max(0, Math.min(1, (x * dx + z * dz) / l2)) : 0, u = x - t * dx, v = z - t * dz;
                if (u * u + v * v < r * r) to[c] = k;
            }
        }
    };
    const line = (pts: readonly XZ[], r: number, k: 1 | 2, to = kind) => { for (let i = 0; i + 1 < pts.length; i++) stretch(pts[i]!, pts[i + 1]!, r, k, to); };
    for (const { it } of near.roads) line(it.pts, it.width / 2, 1, street);
    for (const f of fences) line(f.pts, thick(f.kind, f.h) + BODY, 1);
    for (const { it } of near.barriers) line(it.pts, thick(it.kind, it.h) + BODY, 2);
    // (nobody is led over the railway)
    for (const { it } of near.rails) line(it.pts, TRACK_CLEAR - 1, 2);
    for (const { it } of near.points) stretch(it, it, BODY + 0.2, 2, kind);
    // (a house's walls all round shut what is inside)
    for (const { it } of near.houses) line([...it.footprint, it.footprint[0]!], BODY, 2);
    for (const t of things) for (let j = lo(t.z - z0 - 3), je = hi(t.z - z0 + 3); j <= je; j++) for (let i = lo(t.x - x0 - 3), ie = hi(t.x - x0 + 3); i <= ie; i++) {
        if (atThing(t, x0 + (i - n) * CELL, z0 + (j - n) * CELL, BODY)) kind[j * w + i] = 2;
    }
    const look = (i: number) => {
        const u = (i % w - n) * CELL, v = (Math.floor(i / w) - n) * CELL, d = u * u + v * v, x = x0 + u, z = z0 + v;
        return d < (BESIDE - CELL) ** 2 || d > FAR * FAR || x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ ? 2 : kind[i]!;
    };
    // from beside the trampoline outwards; whoever must go through a hedge waits until every open way is tried
    const from = new Int32Array(w * w).fill(-1);
    let open: number[] = [], later: number[] = [];
    for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, c = (Math.round((Math.sin(a) * BESIDE) / CELL) + n) * w + Math.round((Math.cos(a) * BESIDE) / CELL) + n;
        if (look(c) < 2 && from[c] < 0) { from[c] = c; (look(c) ? later : open).push(c); }
    }
    const steps = [1, -1, w, -w];
    while (open.length || later.length) {
        if (!open.length) { open = later; later = []; }
        const next: number[] = [];
        for (const c of open) {
            if (street[c]) {
                const through: XZ[] = [];
                for (let i = c; ; i = from[i]!) { if (look(i) === 1) through.push(at(i)); if (from[i] === i) return through; }
            }
            const here = kind[c]!;
            for (const d of steps) {
                const e = c + d;
                if (e < 0 || e >= w * w || from[e] >= 0) continue;
                const k = look(e);
                if (k === 2) continue;
                from[e] = c;
                // (only from free ground into a hedge costs)
                (k > here ? later : next).push(e);
            }
        }
        open = next;
    }
    return null;
}

/** Opens the hedges and fences where `gap` says so, what is left of them at least 3.3 m long. */
export function openFences(fences: readonly GardenFence[], gap: (p: XZ) => boolean): GardenFence[] {
    return fences.flatMap((f) => {
        const [a, b] = f.pts, d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const n = Math.ceil(d / 0.25), at = (k: number): XZ => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const cuts: GardenFence[] = [];
        let from = -1, whole = true;
        for (let k = 0; k <= n + 1; k++) {
            const open = k > n || gap(at(k));
            if (k <= n && open) whole = false;
            if (!open && from < 0) from = k;
            if (open && from >= 0) { if (k - from > 13) cuts.push({ ...f, pts: [at(from), at(k - 1)] }); from = -1; }
        }
        return whole ? [f] : cuts;
    });
}
