// Level crossings on the light ground: where a road out there meets the line at the rails' height (the line
// stands less than `bank` m over or under the natural ground there: lightWork.ts BANK), the road goes over
// the track. The ground is raised to the rails' top there (the road lies on it, so cars, walkers and the
// collider all go over), concrete panels lie between and beside the rails, and each way in has an Andreaskors
// with its light signal on the right of the road. Pure, no three: it runs in the light worker.

import type { FarRoad } from './roads.ts';

type XZ = [number, number];
type V3 = [number, number, number];

/** One track of a crossing: where the road's middle line meets it, the rail's top there and its direction. */
export type CrossingTrack = { x: number; z: number; y: number; rx: number; rz: number };
/** A road over the line at the rails' height: its middle point, direction (ux, uz), width, and the tracks it crosses. */
export type Crossing = { x: number; z: number; ux: number; uz: number; w: number; kind: string; oneway: boolean; tracks: CrossingTrack[] };

/** The ground under a road over the track lies this far under the rails' top (m): the road on it lies some 6 cm under
 *  the rails, and the panels (PANEL_DOWN) stand clear of it however the ground's coarse grid lays it. */
export const CROSS_DROP = 0.12;
/** The level part, out from each rail's middle line across it (m): the panels and a metre of road beyond. */
export const CROSS_FLAT = 2.6;
/** The panels between and beside the rails reach this far from the track's middle line (m). */
export const PANEL_HALF = 1.45;
/** The road climbs to the rails at most this steeply (rise per metre), over at least CROSS_RAMP_MIN m. */
export const CROSS_GRADE = 0.08, CROSS_RAMP_MIN = 5, CROSS_RAMP_MAX = 25;
/** The ground beside the road is raised with it this far out from its edge (m), then eased back over a grid step. */
export const CROSS_SHOULDER = 1.5, CROSS_EASE = 5;
/** Where the signs stand: this far from the nearest rail's middle line, measured across the track (m), and out
 *  from the road's edge. */
export const SIGN_FROM_RAIL = 4.5, SIGN_OUT = 0.9;

const smooth = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** A road's line as the crossings look at it: its points (m), width, kind, whether it is one way (along its points). */
export type CrossLine = { pts: XZ[]; w: number; kind: string; oneway?: boolean };

/** The level crossings of `roads` (a far block's: bridges, `b`, are none) with the rails (segments x, y, z, x, y, z…)
 *  within `margin` m of the box from (x0, z0), `size` m square. `natural(x, z)`: the ground as the terrain model has it. */
export function levelCrossings(roads: FarRoad[], rails: ArrayLike<number>, natural: (x: number, z: number) => number, bank: number,
    x0: number, z0: number, size: number, margin = 45): Crossing[] {
    const lines: CrossLine[] = [];
    for (const r of roads) {
        if (r.b) continue;
        const pts: XZ[] = [];
        for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k]! / 10, r.p[k + 1]! / 10]);
        lines.push({ pts, w: r.w, kind: r.k, oneway: !!r.o });
    }
    return crossingsOf(lines, rails, (x, z, top) => Math.abs(top - natural(x, z)) <= bank, x0, z0, size, margin);
}

/** Where `lines` cross the rails at the rails' height (`level(x, z, top)`), near the box from (x0, z0), `size` m square. */
export function crossingsOf(lines: CrossLine[], rails: ArrayLike<number>, level: (x: number, z: number, top: number) => boolean,
    x0: number, z0: number, size: number, margin = 45): Crossing[] {
    const out: Crossing[] = [];
    for (const r of lines) {
        const pts = r.pts;
        const mine: { t: CrossingTrack; ux: number; uz: number }[] = [];
        for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i]!, q = pts[i + 1]!;
            if (Math.max(a[0], q[0]) < x0 - margin || Math.min(a[0], q[0]) > x0 + size + margin
                || Math.max(a[1], q[1]) < z0 - margin || Math.min(a[1], q[1]) > z0 + size + margin) continue;
            const l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1;
            for (let k = 0; k + 5 < rails.length; k += 6) {
                const cx = rails[k]!, cy = rails[k + 1]!, cz = rails[k + 2]!, dx = rails[k + 3]!, dy = rails[k + 4]!, dz = rails[k + 5]!;
                const den = (q[0] - a[0]) * (dz - cz) - (q[1] - a[1]) * (dx - cx);
                if (Math.abs(den) < 1e-9) continue;
                const u = ((cx - a[0]) * (dz - cz) - (cz - a[1]) * (dx - cx)) / den, v = ((cx - a[0]) * (q[1] - a[1]) - (cz - a[1]) * (q[0] - a[0])) / den;
                if (u < 0 || u > 1 || v < 0 || v > 1) continue;
                const x = a[0] + (q[0] - a[0]) * u, z = a[1] + (q[1] - a[1]) * u, y = cy + (dy - cy) * v;
                if (!level(x, z, y)) continue;
                const rl = Math.hypot(dx - cx, dz - cz) || 1;
                mine.push({ t: { x, z, y, rx: (dx - cx) / rl, rz: (dz - cz) / rl }, ux: (q[0] - a[0]) / l, uz: (q[1] - a[1]) / l });
            }
        }
        // the tracks one road crosses side by side are one crossing (a rail segment's ends count once)
        const groups: (typeof mine)[] = [];
        for (const m of mine) {
            const g = groups.find((g) => g.some((o) => Math.hypot(o.t.x - m.t.x, o.t.z - m.t.z) < 12));
            if (!g) { groups.push([m]); continue; }
            if (!g.some((o) => Math.hypot(o.t.x - m.t.x, o.t.z - m.t.z) < 0.5)) g.push(m);
        }
        for (const g of groups) {
            const x = g.reduce((s, m) => s + m.t.x, 0) / g.length, z = g.reduce((s, m) => s + m.t.z, 0) / g.length;
            out.push({ x, z, ux: g[0]!.ux, uz: g[0]!.uz, w: r.w, kind: r.kind, oneway: !!r.oneway, tracks: g.map((m) => m.t) });
        }
    }
    return out;
}

/** Roads on foot or by bicycle get the panels but no signs. */
const NO_SIGNS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway']);

/** The sine of the angle between the road and a track (kept off 0, a road along the rails). */
const sinOf = (c: Crossing, t: CrossingTrack) => Math.max(0.25, Math.abs(c.ux * t.rz - c.uz * t.rx));

/** Ground height `h` at (x, z), raised where a crossing's road goes over the track: level with the rails' top less
 *  CROSS_DROP across the track, climbing to it along the road from the ground beside the bed, and the shoulders
 *  with it. Elsewhere `h` as it is. */
export function crossingGround(crossings: Crossing[], x: number, z: number, h: number): number {
    for (const c of crossings) {
        const px = x - c.x, pz = z - c.z, along = px * c.ux + pz * c.uz;
        if (Math.abs(along) > CROSS_RAMP_MAX + 15) continue;
        const across = Math.abs(px * c.uz - pz * c.ux);
        const wl = 1 - smooth((across - c.w / 2 - CROSS_SHOULDER) / CROSS_EASE);
        if (wl <= 0) continue;
        // the nearest track along the road: how far past its level part, and its top
        let best = Infinity, top = 0;
        for (const t of c.tracks) {
            const s = sinOf(c, t), dr = Math.abs((x - t.x) * t.rz - (z - t.z) * t.rx);
            const past = Math.max(0, (dr - CROSS_FLAT) / s);
            if (past < best) { best = past; top = t.y - CROSS_DROP; }
        }
        const L = Math.min(CROSS_RAMP_MAX, Math.max(CROSS_RAMP_MIN, Math.abs(h - top) / CROSS_GRADE));
        const target = top + (h - top) * smooth(best / L);
        h = h + (target - h) * wl;
    }
    return h;
}

/** The panels of a crossing, one parallelogram per track: along the road's edges, PANEL_HALF either side of
 *  the track's middle line. */
export function crossingPanels(c: Crossing): XZ[][] {
    return c.tracks.map((t) => {
        const s = sinOf(c, t), a = (c.w / 2 - 0.1) / s, b = PANEL_HALF / s;
        const P = (i: number, j: number): XZ => [t.x + t.rx * a * i + c.ux * b * j, t.z + t.rz * a * i + c.uz * b * j];
        return [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
    });
}

/** What a crossing's panels are made of: grey concrete slabs, a dark flangeway groove inside each rail (the
 *  rail's head is 0.7175..0.7895 m from the track's middle, rails.ts) and a joint across the track every
 *  `JOINT` m, so the crossing reads as panels in the track and never as asphalt. */
export type PanelPiece = { q: XZ[]; kind: 'slab' | 'groove' | 'joint'; track: number };
const GROOVE = [0.64, 0.715] as const, JOINT = 1.2, JOINT_W = 0.035;

/** The pieces of a crossing's panels (`crossingPanels`, cut up): each slab, then grooves and joints over it. */
export function panelPieces(c: Crossing): PanelPiece[] {
    const out: PanelPiece[] = [];
    c.tracks.forEach((t, track) => {
        const s = sinOf(c, t), a = (c.w / 2 - 0.1) / s;
        // a point `l` m along the track from its crossing point, `d` m out from the track's middle
        const P = (l: number, d: number): XZ => [t.x + t.rx * l + c.ux * (d / s), t.z + t.rz * l + c.uz * (d / s)];
        const quad = (l0: number, l1: number, d0: number, d1: number) => [P(l0, d0), P(l1, d0), P(l1, d1), P(l0, d1)];
        out.push({ q: quad(-a, a, -PANEL_HALF, PANEL_HALF), kind: 'slab', track });
        for (const sg of [-1, 1]) out.push({ q: quad(-a, a, sg * GROOVE[0], sg * GROOVE[1]), kind: 'groove', track });
        // the joints, measured along the track (where the modules butt), cut at the grooves
        const n = Math.floor((2 * a) / JOINT);
        for (let k = 1; k <= n; k++) {
            const l = -a + k * JOINT;
            if (l > a - 0.3) break;
            for (const [d0, d1] of [[-PANEL_HALF, -GROOVE[1] - 0.075], [-GROOVE[0], GROOVE[0]], [GROOVE[1] + 0.075, PANEL_HALF]] as const)
                out.push({ q: quad(l - JOINT_W / 2, l + JOINT_W / 2, d0, d1), kind: 'joint', track });
        }
    });
    return out;
}

/** Where a crossing's signs stand, one for each way in (none on a path), on the right of the road as one comes to the rails, and
 *  which way they face (towards the traffic coming). */
export function signsOf(c: Crossing): { x: number; z: number; fx: number; fz: number }[] {
    const out: { x: number; z: number; fx: number; fz: number }[] = [];
    if (NO_SIGNS.has(c.kind)) return out;
    // a one-way road is driven along its points: only the way in from its start has a sign
    for (const sg of c.oneway ? [-1] : [1, -1]) {
        // the outermost track on this side, and the sign beyond it
        let reach = 0;
        for (const t of c.tracks) {
            const off = ((t.x - c.x) * c.ux + (t.z - c.z) * c.uz) * sg;
            reach = Math.max(reach, off + SIGN_FROM_RAIL / sinOf(c, t));
        }
        reach = Math.min(reach, 14);
        // one comes in going -sg·u: the right of that way is (sg·uz, -sg·ux)
        const dx = -sg * c.ux, dz = -sg * c.uz, rx = -dz, rz = dx, out_ = c.w / 2 + SIGN_OUT;
        out.push({ x: c.x + c.ux * sg * reach + rx * out_, z: c.z + c.uz * sg * reach + rz * out_, fx: -dx, fz: -dz });
    }
    return out;
}

/** What the signs are built into: the vertex layout of the roads' deck parts (roads.ts). */
export type SignOut = { pos: number[]; nrm: number[]; col: number[]; tuv: number[]; srf: number[]; idx: number[] };

const lin = (hex: string) => [1, 3, 5].map((k) => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as V3;
const WHITE = lin('#f1f0ec'), RED = lin('#c4121f'), BLACK = lin('#1c1c1e'), POST = lin('#9a9ea3'), LAMP = lin('#5a0d0d');
const S_PLAIN = 3;
/** The sign: a post, the cross's centre over the ground, its arms (length, width, the red rim round them), the light
 *  signal's plate under it, and its two lamps (m). */
export const POST_TOP = 3.05, CROSS_Y = 2.6, ARM = 1.25, ARM_W = 0.2, RIM = 0.035, PLATE_Y = 1.95, LAMP_R = 0.13;

/** A box: centre `p`, three unit axes, half sizes. */
function box(o: SignOut, p: V3, ax: V3[], half: V3, c: V3) {
    for (let k = 0; k < 3; k++) for (const sg of [1, -1]) {
        const n = ax[k]!, a = ax[(k + 1) % 3]!, b = ax[(k + 2) % 3]!, hn = half[k]! * sg, ha = half[(k + 1) % 3]!, hb = half[(k + 2) % 3]!;
        const at = (i: number, j: number): V3 => [0, 1, 2].map((d) => p[d]! + n[d]! * hn + a[d]! * ha * i + b[d]! * hb * j) as V3;
        const q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], base = o.pos.length / 3, N = n.map((v) => v * sg) as V3;
        for (const v of q) { o.pos.push(v[0], v[1], v[2]); o.nrm.push(N[0], N[1], N[2]); o.col.push(c[0], c[1], c[2]); o.tuv.push(v[0] + v[1], v[2] + v[1]); o.srf.push(S_PLAIN, 0.8, 99); }
        // wound to face along N
        const ux = q[1]![0] - q[0]![0], uy = q[1]![1] - q[0]![1], uz = q[1]![2] - q[0]![2], vx = q[2]![0] - q[0]![0], vy = q[2]![1] - q[0]![1], vz = q[2]![2] - q[0]![2];
        const same = (uy * vz - uz * vy) * N[0] + (uz * vx - ux * vz) * N[1] + (ux * vy - uy * vx) * N[2] > 0;
        if (same) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else o.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
}

/** One crossing sign standing on ground `y` at (x, z), facing (fx, fz): the Andreaskors (white, red rim) with the
 *  light signal under it, as on the line's crossings with lights. */
export function signMesh(o: SignOut, s: { x: number; z: number; fx: number; fz: number }, y: number) {
    const N: V3 = [s.fx, 0, s.fz], R: V3 = [-s.fz, 0, s.fx], U: V3 = [0, 1, 0];
    const at = (r: number, up: number, f: number): V3 => [s.x + R[0] * r + N[0] * f, y + up, s.z + R[2] * r + N[2] * f];
    box(o, at(0, POST_TOP / 2, 0), [R, U, N], [0.045, POST_TOP / 2, 0.045], POST);
    const k = Math.SQRT1_2;
    for (const sg of [1, -1]) {
        const A: V3 = [R[0] * k * sg, k, R[2] * k * sg], B: V3 = [-R[0] * k, k * sg, -R[2] * k];
        // the grey back (what one sees from the other side), the red rim on it, the white arm a little in front
        box(o, at(0, CROSS_Y, 0.05), [A, B, N], [ARM / 2 + RIM, ARM_W / 2 + RIM, 0.012], POST);
        box(o, at(0, CROSS_Y, 0.07), [A, B, N], [ARM / 2 + RIM, ARM_W / 2 + RIM, 0.008], RED);
        box(o, at(0, CROSS_Y, 0.085), [A, B, N], [ARM / 2, ARM_W / 2, 0.006], WHITE);
    }
    // the light signal: a black plate across the post, a lamp at each end with its hood
    box(o, at(0, PLATE_Y, 0.07), [R, U, N], [0.42, 0.2, 0.02], BLACK);
    for (const sg of [1, -1]) {
        box(o, at(sg * 0.27, PLATE_Y, 0.1), [R, U, N], [LAMP_R, LAMP_R, 0.012], LAMP);
        box(o, at(sg * 0.27, PLATE_Y + LAMP_R + 0.015, 0.17), [R, U, N], [LAMP_R + 0.02, 0.012, 0.08], BLACK);
    }
}

/** How far under the rails' top the panels' top lies, and how deep their edges go into the ground (m). */
export const PANEL_DOWN = 0.015, PANEL_DEPTH = 0.3;
const SLAB = lin('#8f8d87'), GROOVE_C = lin('#1e1e1f'), JOINT_C = lin('#5f5e5a'), EDGE = lin('#6e6c67');

/** A flat quad at height `y`, wound to face `up` (or down when -1), with normal `n`. */
function quad(o: SignOut, q: V3[], n: V3, c: V3) {
    const base = o.pos.length / 3;
    for (const v of q) { o.pos.push(v[0], v[1], v[2]); o.nrm.push(n[0], n[1], n[2]); o.col.push(c[0], c[1], c[2]); o.tuv.push(v[0] + v[1], v[2] + v[1]); o.srf.push(S_PLAIN, 0.9, 99); }
    const ux = q[1]![0] - q[0]![0], uy = q[1]![1] - q[0]![1], uz = q[1]![2] - q[0]![2], vx = q[2]![0] - q[0]![0], vy = q[2]![1] - q[0]![1], vz = q[2]![2] - q[0]![2];
    const same = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
    if (same) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else o.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

/** The panels of the tracks of `c` that `keep` keeps (by index), level with the rails as real ones are, whatever
 *  the ground under them does: a slab PANEL_DOWN under the rails' top with its edges down into the ground, and
 *  its grooves and joints on it. */
export function panelMesh(o: SignOut, c: Crossing, keep: (k: number) => boolean = () => true) {
    for (const p of panelPieces(c)) {
        const t = c.tracks[p.track]!;
        if (!keep(p.track)) continue;
        const y = t.y - PANEL_DOWN + (p.kind === 'slab' ? 0 : 0.006);
        quad(o, p.q.map(([x, z]) => [x, y, z] as V3), [0, 1, 0], p.kind === 'slab' ? SLAB : p.kind === 'groove' ? GROOVE_C : JOINT_C);
        if (p.kind !== 'slab') continue;
        // its edges, facing out from its middle
        const mx = p.q.reduce((v, [x]) => v + x, 0) / 4, mz = p.q.reduce((v, [, z]) => v + z, 0) / 4;
        for (let e = 0; e < 4; e++) {
            const [ax, az] = p.q[e]!, [bx, bz] = p.q[(e + 1) % 4]!;
            let nx = bz - az, nz = -(bx - ax);
            const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
            if (nx * ((ax + bx) / 2 - mx) + nz * ((az + bz) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
            quad(o, [[ax, y, az], [bx, y, bz], [bx, y - PANEL_DEPTH, bz], [ax, y - PANEL_DEPTH, az]], [nx, 0, nz], EDGE);
        }
    }
}

/** Is (x, z) on one of the crossings' panels? (No middle line is painted there.) */
export function onPanel(crossings: Crossing[], x: number, z: number): boolean {
    for (const c of crossings) for (const t of c.tracks) {
        if (Math.abs((x - t.x) * t.rz - (z - t.z) * t.rx) > PANEL_HALF + 0.3) continue;
        if (Math.abs((x - c.x) * c.uz - (z - c.z) * c.ux) <= c.w / 2) return true;
    }
    return false;
}
