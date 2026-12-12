// Small solids the footbridge is built of (footbridge.ts): boxes between points, round tubes,
// glass that also stops you, and straight stairs. Plain geometry into MeshBuilders.
import { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import type { XZ, P3 } from './bridge-site.ts';

export const lerp2 = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const add2 = (p: XZ, d: XZ, s: number): XZ => [p[0] + d[0] * s, p[1] + d[1] * s];
export const unit2 = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
export const dist2 = (a: XZ, b: XZ) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** left of a direction, seen from above (x east, z south): turns d by +90° */
export const left2 = (d: XZ): XZ => [d[1], -d[0]];

/**
 * A box from plan point a to b, `w` wide across, its bottom at ya (at a) .. yb (at b) and `t`
 * thick: beams, chords, treads, slabs. Six faces.
 */
export function beam(m: MeshBuilder, a: XZ, b: XZ, ya: number, yb: number, w: number, t: number, col: Color) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
    const c = (p: XZ, y: number, s: number): V3 => [p[0] + nx * s, y, p[1] + nz * s];
    const A0 = c(a, ya, -1), A1 = c(a, ya, 1), B0 = c(b, yb, -1), B1 = c(b, yb, 1);
    const T = (v: V3): V3 => [v[0], v[1] + t, v[2]];
    m.quad(T(A0), T(B0), T(B1), T(A1), col, [0, 1, 0]);
    m.quad(A0, B0, B1, A1, col, [0, -1, 0]);
    m.quad(A0, B0, T(B0), T(A0), col, [-nx, 0, -nz]);
    m.quad(A1, B1, T(B1), T(A1), col, [nx, 0, nz]);
    m.quad(A0, A1, T(A1), T(A0), col, [-dx, 0, -dz]);
    m.quad(B0, B1, T(B1), T(B0), col, [dx, 0, dz]);
}

/** A square post `2r` wide from y0 to y1, its faces along `d` (default: x). */
export function post(m: MeshBuilder, p: XZ, y0: number, y1: number, r: number, col: Color, d: XZ = [1, 0]) {
    beam(m, add2(p, d, -r), add2(p, d, r), y0, y0, 2 * r, y1 - y0, col);
}

/** A straight member of square section `w` between two points in space (a diagonal, a brace). */
export function strut(m: MeshBuilder, a: P3, b: P3, w: number, col: Color) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(d[0], d[1], d[2]) || 1;
    // one face pair horizontal across the member, the other in its vertical plane
    let hx = -d[2], hz = d[0];
    const hl = Math.hypot(hx, hz);
    if (hl < 1e-6) { hx = 1; hz = 0; } else { hx /= hl; hz /= hl; }
    // v = h × d / L (unit, up-ish)
    const vx = (0 * d[2] - hz * d[1]) / L, vy = (hz * d[0] - hx * d[2]) / L, vz = (hx * d[1] - 0 * d[0]) / L;
    const s = w / 2;
    const corner = (p: P3, i: number, j: number): V3 => [p[0] + (hx * i + vx * j) * s, p[1] + vy * j * s, p[2] + (hz * i + vz * j) * s];
    const ring: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
        const [i0, j0] = ring[k], [i1, j1] = ring[(k + 1) % 4];
        const nI = (i0 + i1) / 2, nJ = (j0 + j1) / 2;
        m.quad(corner(a, i0, j0), corner(b, i0, j0), corner(b, i1, j1), corner(a, i1, j1), col, [hx * nI + vx * nJ, vy * nJ, hz * nI + vz * nJ]);
    }
    m.quad(corner(a, -1, -1), corner(a, -1, 1), corner(a, 1, 1), corner(a, 1, -1), col, [-d[0], -d[1], -d[2]]);
    m.quad(corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1), col, d);
}

/** A round tube of radius r between two points (handrails, the roof's rounded edge), `n` sides. */
export function tube(m: MeshBuilder, a: P3, b: P3, r: number, col: Color, n = 6, from = 0, to = Math.PI * 2) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(d[0], d[1], d[2]) || 1;
    let hx = -d[2], hz = d[0];
    const hl = Math.hypot(hx, hz);
    if (hl < 1e-6) { hx = 1; hz = 0; } else { hx /= hl; hz /= hl; }
    const vx = (-hz * d[1]) / L, vy = (hz * d[0] - hx * d[2]) / L, vz = (hx * d[1]) / L;
    const at = (p: P3, t: number): V3 => {
        const c = Math.cos(t), s = Math.sin(t);
        return [p[0] + (hx * c + vx * s) * r, p[1] + vy * s * r, p[2] + (hz * c + vz * s) * r];
    };
    for (let i = 0; i < n; i++) {
        const t0 = from + ((to - from) * i) / n, t1 = from + ((to - from) * (i + 1)) / n, tm = (t0 + t1) / 2;
        const c = Math.cos(tm), s = Math.sin(tm);
        m.quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1), col, [hx * c + vx * s, vy * s, hz * c + vz * s]);
    }
}

/** A flat square of side 2r facing `n` (a fixing button, a downlight): one quad. */
export function patch(m: MeshBuilder, c: P3, n: V3, r: number, col: Color) {
    let ux = -n[2], uz = n[0];
    const ul = Math.hypot(ux, uz);
    let u: V3, v: V3;
    if (ul < 1e-6) { u = [r, 0, 0]; v = [0, 0, n[1] > 0 ? -r : r]; } else {
        ux /= ul; uz /= ul;
        u = [ux * r, 0, uz * r];
        // v = n × u
        v = [n[1] * u[2], n[2] * u[0] - n[0] * u[2], -n[1] * u[0]];
        const vl = Math.hypot(v[0], v[1], v[2]) || 1;
        v = [(v[0] / vl) * r, (v[1] / vl) * r, (v[2] / vl) * r];
    }
    const P = (i: number, j: number): V3 => [c[0] + u[0] * i + v[0] * j, c[1] + u[1] * i + v[1] * j, c[2] + u[2] * i + v[2] * j];
    m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), col, n);
}

/** Board-marked concrete (the piers): a box whose faces are cut into upright board strips, each a little lighter or darker. */
export function concrete(m: MeshBuilder, c: XZ, along: XZ, hl: number, hw: number, y0: number, y1: number, base: Color) {
    const a = along, n = left2(a);
    const corners: XZ[] = [add2(add2(c, a, -hl), n, -hw), add2(add2(c, a, hl), n, -hw), add2(add2(c, a, hl), n, hw), add2(add2(c, a, -hl), n, hw)];
    for (let f = 0; f < 4; f++) {
        const p = corners[f], q = corners[(f + 1) % 4], L = dist2(p, q), k = Math.max(1, Math.round(L / 0.15));
        const d = unit2(p, q), out: V3 = [d[1], 0, -d[0]];
        for (let i = 0; i < k; i++) {
            const s = Math.sin((i + 1) * 12.9898 + f * 78.233 + c[0]) * 43758.5453, v = 0.93 + 0.1 * (s - Math.floor(s));
            const col = new Color(base.r * v, base.g * v, base.b * v);
            const a0 = lerp2(p, q, i / k), a1 = lerp2(p, q, (i + 1) / k);
            m.quad([a0[0], y0, a0[1]], [a1[0], y0, a1[1]], [a1[0], y1, a1[1]], [a0[0], y1, a0[1]], col, out);
        }
    }
    m.quad([corners[0][0], y1, corners[0][1]], [corners[3][0], y1, corners[3][1]], [corners[2][0], y1, corners[2][1]], [corners[1][0], y1, corners[1][1]], base, [0, 1, 0]);
}

export type Stair = {
    /** the top of the first tread's edge, the middle of the flight, and which way is down (plan) */
    top: XZ;
    dir: XZ;
    topY: number;
    /** the foot, as far along `dir` as it may go, and its floor height */
    foot: XZ;
    footY: number;
    width: number;
    /** at most this many risers between landings */
    maxRisers?: number;
    /** landings between flights (m along) */
    landing?: number;
};

export type Flight = { a: XZ; b: XZ; ya: number; yb: number; risers: number; tread: number };
export type StairPlan = { flights: Flight[]; landings: { a: XZ; b: XZ; y: number }[]; head: { a: XZ; b: XZ; y: number } | null; foot: XZ; rise: number };

/**
 * How a straight stair from `top` to `foot` goes: risers of about 17 cm, flights of at most
 * `maxRisers`, landings between them, treads 28..34 cm, and what length is left over as a landing
 * at its head. Pure.
 */
export function planStair(s: Stair): StairPlan {
    const drop = s.topY - s.footY, run = dist2(s.top, s.foot);
    const risers = Math.max(2, Math.round(drop / 0.17)), rise = drop / risers;
    const maxR = s.maxRisers ?? 14, nFlights = Math.ceil(risers / maxR), land = s.landing ?? 1.5;
    const per: number[] = [];
    for (let i = 0; i < nFlights; i++) per.push(Math.floor(risers / nFlights) + (i < risers % nFlights ? 1 : 0));
    const treads = per.reduce((n, r) => n + r - 1, 0);
    const tread = Math.min(0.34, Math.max(0.28, (run - land * (nFlights - 1)) / treads));
    const used = tread * treads + land * (nFlights - 1);
    const headLen = Math.max(0, run - used);
    const flights: Flight[] = [], landings: StairPlan['landings'] = [];
    let p = add2(s.top, s.dir, headLen), y = s.topY;
    const head = headLen > 0.05 ? { a: s.top, b: p, y: s.topY } : null;
    per.forEach((r, i) => {
        const b = add2(p, s.dir, tread * (r - 1)), yb = y - rise * r;
        flights.push({ a: p, b, ya: y, yb, risers: r, tread });
        p = b; y = yb;
        if (i < per.length - 1) { const q = add2(p, s.dir, land); landings.push({ a: p, b: q, y }); p = q; }
    });
    return { flights, landings, head, foot: p, rise };
}
