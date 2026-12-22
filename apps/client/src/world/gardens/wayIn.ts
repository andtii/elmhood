// The way to a garden's trampoline (trampoline/): the walk from the street to it that goes through the fewest of the
// gardens' own hedges and fences, found on a grid as wide as somebody on foot. plan.ts opens a gap where it goes
// through one, and leaves the trampoline out when no walk gets there. Pure.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import { TRACK_CLEAR, type Site } from '../site.ts';
import { SOLID } from './models.ts';
import type { Garden, GardenFence, Strip, Thing } from './plan.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { edgeDist } from '../../../../../packages/protocol/src/segment.ts';
import { halfThick } from '../../../../../packages/protocol/src/barriersOff.ts';

/** The grid (m), how wide a body is with some room (its radius, m), and how far off the street may be (m). */
const CELL = 0.3, BODY = 0.36, FAR = 45;
/** Half a trampoline and a body beside it (m). */
export const BESIDE = 1.3 + BODY;

/** Whether (x, z) is within `r` of the box a thing is solid as. */
function atThing(t: Thing, x: number, z: number, r: number) {
    const box = SOLID[t.kind];
    if (!box) return t.kind === 'tree' && (t.x - x) ** 2 + (t.z - z) ** 2 < (0.2 + r) ** 2;
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = x - t.x, dz = z - t.z;
    return Math.abs(dx * c - dz * s) < box[0] + r && Math.abs(dx * s + dz * c) < box[2] + r;
}

type Search = {
    /** how far out from the place one starts, and how wide who goes there is (its radius, m) */ beside: number; body: number;
    /** nobody goes farther into these than `into` (m): the neighbours' plots */ shut?: { rings: readonly (readonly XZ[])[]; into: number };
    /** also the end of the way, as a street is */ goals?: readonly Strip[];
};
/** A walk from (x0, z0) to a street or a path, the one through the fewest of the gardens' hedges and fences, step by step on the grid;
 *  `hedge`: that step stands in one. Null when there is none. */
function walk(site: Site, bounds: GenTile['bounds'], gardens: readonly Garden[], x0: number, z0: number, { beside, body, shut, goals }: Search): { steps: { p: XZ; hedge: boolean }[]; /** straight from a to b, with no more than `most` steps in a hedge */ free(a: XZ, b: XZ, most: number): boolean } | null {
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
    for (const s of goals ?? []) line([s.a, s.b], s.w / 2, 1, street);
    // (no street within reach: nothing to look for)
    if (!street.includes(1)) return null;
    for (const f of fences) line(f.pts, halfThick(f) + body, 1);
    for (const { it } of near.barriers) line(it.pts, halfThick(it) + body, 2);
    // (nobody is led over the railway)
    for (const { it } of near.rails) line(it.pts, TRACK_CLEAR, 2);
    for (const { it } of near.points) stretch(it, it, body + 0.2, 2, kind);
    // (a house's walls all round shut what is inside)
    for (const { it } of near.houses) line([...it.footprint, it.footprint[0]!], body, 2);
    for (const t of things) for (let j = lo(t.z - z0 - 3), je = hi(t.z - z0 + 3); j <= je; j++) for (let i = lo(t.x - x0 - 3), ie = hi(t.x - x0 + 3); i <= ie; i++) {
        if (atThing(t, x0 + (i - n) * CELL, z0 + (j - n) * CELL, body)) kind[j * w + i] = 2;
    }
    const rings = (shut?.rings ?? []).map((r) => ({ r, box: [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))] as const })).filter(({ box }) => box[0] < x0 + FAR && box[2] > x0 - FAR && box[1] < z0 + FAR && box[3] > z0 - FAR);
    const deep = (x: number, z: number) => rings.some(({ r, box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && inRing(r, x, z) && edgeDist(r, x, z) > shut!.into);
    const known = new Int8Array(w * w).fill(-1), look = (i: number) => (known[i]! >= 0 ? known[i]! : (known[i] = judge(i)));
    const judge = (i: number) => {
        const u = (i % w - n) * CELL, v = (Math.floor(i / w) - n) * CELL, d = u * u + v * v, x = x0 + u, z = z0 + v;
        return (beside > 0 && d < (beside - CELL) ** 2) || deep(x, z) || d > FAR * FAR || x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ ? 2 : kind[i]!;
    };
    // from beside the place outwards; whoever must go through a hedge waits until every open way is tried
    const from = new Int32Array(w * w).fill(-1);
    let open: number[] = [], later: number[] = [];
    for (let i = 0; i < (beside > 0 ? 24 : 1); i++) {
        const a = (i / 24) * Math.PI * 2, c = (Math.round((Math.sin(a) * beside) / CELL) + n) * w + Math.round((Math.cos(a) * beside) / CELL) + n;
        if (look(c) < 2 && from[c] < 0) { from[c] = c; (look(c) ? later : open).push(c); }
    }
    const steps = [1, -1, w, -w];
    while (open.length || later.length) {
        if (!open.length) { open = later; later = []; }
        const next: number[] = [];
        for (const c of open) {
            if (street[c]) {
                const back: { p: XZ; hedge: boolean }[] = [];
                for (let i = c; ; i = from[i]!) { back.push({ p: at(i), hedge: look(i) === 1 }); if (from[i] === i) break; }
                return {
                    steps: back.reverse(),
                    free: (p, q, most) => { let hedge = 0; const m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (CELL / 2)); for (let k = 1; k < m; k++) { const x = p[0] + ((q[0] - p[0]) * k) / m, z = p[1] + ((q[1] - p[1]) * k) / m; const c = look((Math.round((z - z0) / CELL) + n) * w + Math.round((x - x0) / CELL) + n); if (c === 2 || (c === 1 && ++hedge > most * 2)) return false; } return true; },
                };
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

/** Where the walk from the street to the trampoline at (x0, z0) goes through the gardens' hedges and fences (none:
 *  it is open all the way), or null when there is none. */
export function wayIn(site: Site, bounds: GenTile['bounds'], gardens: readonly Garden[], x0: number, z0: number): XZ[] | null {
    return walk(site, bounds, gardens, x0, z0, { beside: BESIDE, body: BODY })?.steps.filter((s) => s.hedge).map((s) => s.p) ?? null;
}

/** A path runs this far in under the edge of what it comes to (m). */
const UNDER = 0.4;
/** So far into a neighbour's plot a path may go, along its edge (m). */
const EDGE = 1.6;
/** The corners of a path from a door (a metre out from it, at `from`) to a street, a path or the garden's own drive: round what stands there,
 *  along the neighbours' borders and not over their lawns. Null when there is none. */
export function wayOut(site: Site, bounds: GenTile['bounds'], gardens: readonly Garden[], g: Garden, from: XZ, w: number, goals: readonly Strip[] = g.strips): XZ[] | null {
    const found = walk(site, bounds, gardens, from[0], from[1], { beside: 0, body: w / 2 + 0.1, shut: { rings: gardens.filter((o) => o !== g).map((o) => o.plot), into: EDGE }, goals });
    if (!found) return null;
    const { steps, free } = found, out: XZ[] = [steps[0]!.p];
    // as straight as it goes: on to the farthest step one gets to without a corner, and through no more hedge than the walk
    const hedges = [0];
    for (const s of steps) hedges.push(hedges[hedges.length - 1]! + (s.hedge ? 1 : 0));
    for (let i = 0; i < steps.length - 1;) {
        let k = steps.length - 1;
        while (k > i + 1 && !free(steps[i]!.p, steps[k]!.p, hedges[k + 1]! - hedges[i]!)) k--;
        out.push(steps[k]!.p);
        i = k;
    }
    // (in under the street's edge, so no grass shows between)
    const [p, q] = [out[out.length - 2] ?? from, out[out.length - 1]!], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 0) out[out.length - 1] = [q[0] + ((q[0] - p[0]) / l) * UNDER, q[1] + ((q[1] - p[1]) / l) * UNDER];
    return out;
}

/** Opens the hedges and fences where `gap` says so, what is left of them at least 3.3 m long (or `least` quarters of a metre). */
export function openFences(fences: readonly GardenFence[], gap: (p: XZ) => boolean, least = 13): GardenFence[] {
    return fences.flatMap((f) => {
        const [a, b] = f.pts, d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const n = Math.ceil(d / 0.25), at = (k: number): XZ => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const cuts: GardenFence[] = [];
        let from = -1, whole = true;
        for (let k = 0; k <= n + 1; k++) {
            const open = k > n || gap(at(k));
            if (k <= n && open) whole = false;
            if (!open && from < 0) from = k;
            if (open && from >= 0) { if (k - from > least) cuts.push({ ...f, pts: [at(from), at(k - 1)] }); from = -1; }
        }
        return whole ? [f] : cuts;
    });
}
