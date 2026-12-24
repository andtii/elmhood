// Level crossings on the light ground: where a road out there meets the line at the rails' height (the line
// stands less than `bank` m over or under the natural ground there: lightWork.ts BANK), the road goes over
// the track. The ground is raised to the rails' top there (the road lies on it, so walkers, bicycles and the
// collider all go over), concrete panels lie between and beside the rails, and each way in has a cross on the
// right of the road. Those with lights are in town/crossings.json: what stands there is ../../crossings/'s.
// Pure, no three: it runs in the light worker.

import { TRACK, lying } from '../ground/plough.ts';
import type { FarRoad } from './roads.ts';

type XZ = [number, number];
type V3 = [number, number, number];

/** One track of a crossing: where the road's middle line meets it, the rail's top there and its direction. */
export type CrossingTrack = { x: number; z: number; y: number; rx: number; rz: number };
/** A road over the line at the rails' height: its middle point, direction (ux, uz), width, and the tracks it crosses. */
export type Crossing = { x: number; z: number; ux: number; uz: number; w: number; kind: string; oneway: boolean; tracks: CrossingTrack[]; /** a road of gravel */ loose?: boolean };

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
export type CrossLine = { pts: XZ[]; w: number; kind: string; oneway?: boolean; loose?: boolean };

/** The level crossings of `roads` (a far block's: bridges, `b`, are none) with the rails (segments x, y, z, x, y, z…)
 *  within `margin` m of the box from (x0, z0), `size` m square. `natural(x, z)`: the ground as the terrain model has it. */
export function levelCrossings(roads: FarRoad[], rails: ArrayLike<number>, natural: (x: number, z: number) => number, bank: number,
    x0: number, z0: number, size: number, margin = 45): Crossing[] {
    const lines: CrossLine[] = [];
    for (const r of roads) {
        if (r.b) continue;
        const pts: XZ[] = [];
        for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k]! / 10, r.p[k + 1]! / 10]);
        lines.push({ pts, w: r.w, kind: r.k, oneway: !!r.o, loose: !!r.g });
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
            out.push({ x, z, ux: g[0]!.ux, uz: g[0]!.uz, w: r.w, kind: r.kind, oneway: !!r.oneway, tracks: g.map((m) => m.t), ...(r.loose ? { loose: true } : {}) });
        }
    }
    return out;
}

/** Roads on foot or by bicycle get the panels but no cross. */
const NO_CROSS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway']);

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
const GROOVE = [0.64, 0.715] as const, JOINT_W = 0.035;
export const JOINT = 1.2;
/** The slabs' grey. */
export const SLAB_GREY = '#8f8d87';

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

/** A crossing this near one in town/crossings.json is that one (m). */
export const SAME = 25;

/** Where a crossing's crosses stand, one for each way in (none on a path, nor at one of `listed`: that has its own), on the right of the road as one comes to the rails, and
 *  which way they face (towards the traffic coming). */
export function crossesOf(c: Crossing, listed: readonly { x: number; z: number }[] = []): { x: number; z: number; fx: number; fz: number }[] {
    const out: { x: number; z: number; fx: number; fz: number }[] = [];
    if (NO_CROSS.has(c.kind) || listed.some((l) => Math.hypot(l.x - c.x, l.z - c.z) < SAME)) return out;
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

/** What the panels are built into: the vertex layout of the roads' deck parts (roads.ts). */
export type PanelOut = { pos: number[]; nrm: number[]; col: number[]; tuv: number[]; srf: number[]; idx: number[] };
export type Solid = { v: number[]; i: number[] };

const lin = (hex: string) => [1, 3, 5].map((k) => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as V3;
const S_PLAIN = 3;
/** What a crossing's surf says of the snow on it: every car goes over it, so no more lies there than in the wheels' tracks. */
export const DRIVEN = lying(TRACK);
/** How far under the rails' top the panels' top lies, and how deep their edges go into the ground (m). */
export const PANEL_DOWN = 0.015, PANEL_DEPTH = 0.3;
const SLAB = lin(SLAB_GREY), GROOVE_C = lin('#1e1e1f'), JOINT_C = lin('#5f5e5a'), EDGE = lin('#6e6c67');

/** A flat quad, wound to face its normal `n`; solid too, where `solid` is given. */
function quad(o: PanelOut, q: V3[], n: V3, c: V3, solid?: Solid, type = S_PLAIN) {
    const base = o.pos.length / 3;
    for (const v of q) { o.pos.push(v[0], v[1], v[2]); o.nrm.push(n[0], n[1], n[2]); o.col.push(c[0], c[1], c[2]); o.tuv.push(v[0] + v[1], v[2] + v[1]); o.srf.push(type, 0.92, DRIVEN); }
    const ux = q[1]![0] - q[0]![0], uy = q[1]![1] - q[0]![1], uz = q[1]![2] - q[0]![2], vx = q[2]![0] - q[0]![0], vy = q[2]![1] - q[0]![1], vz = q[2]![2] - q[0]![2];
    const same = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
    if (same) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else o.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    if (!solid) return;
    const at = solid.v.length / 3;
    for (const v of q) solid.v.push(v[0], v[1], v[2]);
    for (const k of o.idx.slice(-6)) solid.i.push(at + k - base);
}

/** The road beside the panels: its height (m over the sea) at a place, its colour and its kind of surface. */
export type Beside = { at(x: number, z: number): number; c: V3; type: number };
/** The road comes up to a panel's edge over this far (m), in pieces so long. */
const FILLET = 1.1, FILLET_PIECE = 1.2;

/** The road laid up to the panels of track `t` on both sides of them, so there is no edge to go over: from their top down to the road, FILLET m out. */
function fillets(o: PanelOut, c: Crossing, t: CrossingTrack, road: Beside, solid?: Solid) {
    const s = sinOf(c, t), a = (c.w / 2 - 0.1) / s, y = t.y - PANEL_DOWN, n = Math.ceil((2 * a) / FILLET_PIECE);
    for (const side of [-1, 1]) {
        // a point `l` m along the track, `f` 0 (the panel's edge) .. 1 (the road) of the way out; never under the road
        const P = (l: number, f: number): V3 => {
            const d = (side * (PANEL_HALF + FILLET * f)) / s, x = t.x + t.rx * l + c.ux * d, z = t.z + t.rz * l + c.uz * d, on = road.at(x, z) + 0.004;
            return [x, f ? Math.max(on, y + (on - y) * f) : y, z];
        };
        const low = (p: V3): V3 => [p[0], p[1] - 0.25, p[2]];
        for (let k = 0; k < n; k++) for (const [f, g] of [[0, 0.5], [0.5, 1]] as const) {
            const l0 = -a + (2 * a * k) / n, l1 = -a + (2 * a * (k + 1)) / n, q = [P(l0, f), P(l1, f), P(l1, g), P(l0, g)];
            quad(o, q, [0, 1, 0], road.c, solid, road.type);
            // its ends, at the road's edges
            if (k === 0) quad(o, [q[0]!, q[3]!, low(q[3]!), low(q[0]!)], [-t.rx, 0, -t.rz], road.c);
            if (k === n - 1) quad(o, [q[1]!, q[2]!, low(q[2]!), low(q[1]!)], [t.rx, 0, t.rz], road.c);
        }
    }
}

/** The panels of the tracks of `c` that `keep` keeps (by index), level with the rails as real ones are, whatever
 *  the ground under them does: a slab PANEL_DOWN under the rails' top with its edges down into the ground, and
 *  its grooves and joints on it. What is solid of them goes into `solid`: one walks on the panels, over the road beside them.
 *  `road`: how high the road beside them is, and what it is made of; it is filled up to the panels' long edges (`fillets`). */
export function panelMesh(o: PanelOut, c: Crossing, keep: (k: number) => boolean = () => true, solid?: Solid, road?: Beside) {
    if (road) c.tracks.forEach((t, k) => { if (keep(k)) fillets(o, c, t, road, solid); });
    for (const p of panelPieces(c)) {
        const t = c.tracks[p.track]!;
        if (!keep(p.track)) continue;
        const y = t.y - PANEL_DOWN + (p.kind === 'slab' ? 0 : 0.006);
        quad(o, p.q.map(([x, z]) => [x, y, z] as V3), [0, 1, 0], p.kind === 'slab' ? SLAB : p.kind === 'groove' ? GROOVE_C : JOINT_C, p.kind === 'slab' ? solid : undefined);
        if (p.kind !== 'slab') continue;
        // its edges, facing out from its middle
        const mx = p.q.reduce((v, [x]) => v + x, 0) / 4, mz = p.q.reduce((v, [, z]) => v + z, 0) / 4;
        for (let e = 0; e < 4; e++) {
            const [ax, az] = p.q[e]!, [bx, bz] = p.q[(e + 1) % 4]!;
            let nx = bz - az, nz = -(bx - ax);
            const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
            if (nx * ((ax + bx) / 2 - mx) + nz * ((az + bz) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
            quad(o, [[ax, y, az], [bx, y, bz], [bx, y - PANEL_DEPTH, bz], [ax, y - PANEL_DEPTH, az]], [nx, 0, nz], EDGE, solid);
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
