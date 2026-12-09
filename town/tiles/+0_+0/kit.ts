// Shared parts for the hand-detailed buildings of tile +0_+0. The wall class with the
// plain-surface fix (TileWall) and the text signs (Signs, badge) are the ones tile +0_+1 already
// uses; they are re-exported here so every building in this tile imports from one place.
// (Noted in the claim for a core agent: TileWall, Signs and the helpers below belong in
// @elmhood/town-kit.)
import { Color, ShapeUtils, Vector2 } from 'three';
import { LocalFrame, MeshBuilder, Wall, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import { TileWall } from '../+0_+1/wall.ts';
export { TileWall } from '../+0_+1/wall.ts';
export { Signs, badge, type SignStyle } from '../+0_+1/signs.ts';

/** Walls of one building: wall(ou, ov, nu, nv, len) starts at the left end seen from outside. */
export function wallMaker(body: MeshBuilder, f: LocalFrame) {
    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    return { walls, wall };
}

/** A window with a sill below it (sill colour col, projecting `out`). */
export function windowWithSill(w: Wall, a: number, y: number, wd: number, h: number, o: WindowOptions, col: Color, out = 0.08) {
    w.window(a, y, wd, h, o);
    w.block(a - wd / 2 - 0.05, a + wd / 2 + 0.05, y - 0.07, y, -0.02, out, col);
}

export type HipRoofOptions = {
    /** ridge along the frame's u from u0 to u1 (wall lines); walls at v = -W, +W */
    u0: number; u1: number; W: number;
    /** top surface heights at the wall lines and at the ridge */
    eave: number; ridge: number;
    over?: number; thick?: number;
    colour: Color; under: Color; fascia?: Color;
};

/** A roof hipped at both ends, with thickness, soffit and fascia; ridge along u. */
export function hipRoof(m: MeshBuilder, f: LocalFrame, o: HipRoofOptions) {
    const over = o.over ?? 0.5, t = o.thick ?? 0.16;
    const k = (o.ridge - o.eave) / o.W;
    const ve = o.W + over, ye = o.eave - over * k;
    const ua = o.u0 - over, ub = o.u1 + over;
    const r0 = Math.min(o.u0 + o.W, (o.u0 + o.u1) / 2), r1 = Math.max(o.u1 - o.W, (o.u0 + o.u1) / 2);
    const p = f.P;
    for (const dy of [0, -t]) {
        const top = dy === 0, col = top ? o.colour : o.under;
        const A = p(ua, -ve, ye + dy), B = p(ub, -ve, ye + dy), Cc = p(ub, ve, ye + dy), D = p(ua, ve, ye + dy);
        const R0 = p(r0, 0, o.ridge + dy), R1 = p(r1, 0, o.ridge + dy);
        const q = (a: V3, b: V3, c: V3, d: V3, n: V3) => (top ? m.quad(a, b, c, d, col, n) : m.quad(d, c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        const tr = (a: V3, b: V3, c: V3, n: V3) => (top ? m.tri(a, b, c, col, n) : m.tri(c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(Cc, D, R0, R1, f.N(0, k, 1));
        tr(D, A, R0, f.N(-k, 0, 1));
        tr(B, Cc, R1, f.N(k, 0, 1));
    }
    const fas = o.fascia ?? o.under;
    const ring: [V3, V3, V3][] = [
        [p(ua, -ve, ye), p(ub, -ve, ye), f.N(0, -1, 0)], [p(ub, -ve, ye), p(ub, ve, ye), f.N(1, 0, 0)],
        [p(ub, ve, ye), p(ua, ve, ye), f.N(0, 1, 0)], [p(ua, ve, ye), p(ua, -ve, ye), f.N(-1, 0, 0)],
    ];
    for (const [a, b, n] of ring) m.quad([a[0], a[1] - t - 0.08, a[2]], [b[0], b[1] - t - 0.08, b[2]], [b[0], b[1] + 0.02, b[2]], [a[0], a[1] + 0.02, a[2]], fas, n);
    frameBox(m, f, r0, r1, -0.1, 0.1, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

/** A Juliet railing across a window: frame and a diamond lattice of flat bars. */
export function latticeRail(m: MeshBuilder, w: Wall, a: number, y0: number, wd: number, h: number, col: Color, out = 0.1) {
    const a0 = a - wd / 2, a1 = a + wd / 2, bar = 0.022;
    w.block(a0, a1, y0 + h - 0.03, y0 + h, out - 0.02, out + 0.02, col);
    w.block(a0, a1, y0, y0 + 0.03, out - 0.02, out + 0.02, col);
    for (const e of [a0, a1 - 0.03]) w.block(e, e + 0.03, y0, y0 + h, out - 0.02, out + 0.02, col);
    const cell = h / 2;
    for (const s of [1, -1]) {
        // bars x = x0 + s (y - y0) at 45°, clipped to the frame
        for (let x0 = a0 - h; x0 <= a1 + h; x0 += cell) {
            const xAt = (y: number) => x0 + s * (y - y0);
            // the part of the bar whose x lies inside [a0, a1]
            const lo = s > 0 ? y0 + (a0 - x0) : y0 + (x0 - a1), hi = s > 0 ? y0 + (a1 - x0) : y0 + (x0 - a0);
            const ya = Math.max(y0, lo), yb = Math.min(y0 + h, hi);
            if (yb - ya < 0.04) continue;
            const xa = xAt(ya), xb = xAt(yb);
            m.quad(w.at(xa - bar / 2, ya, out), w.at(xa + bar / 2, ya, out), w.at(xb + bar / 2, yb, out), w.at(xb - bar / 2, yb, out), col, w.n);
        }
    }
}

/** A straight flight of steps out from wall w between a0 and a1, from the ground gy up to y. */
export function steps(w: Wall, a0: number, a1: number, gy: number, y: number, col: Color, tread = 0.33, rise = 0.16, out0 = 0) {
    const n = Math.max(1, Math.round((y - gy) / rise));
    for (let i = 0; i < n; i++) w.block(a0, a1, gy - 0.1, y - (i * (y - gy)) / n, out0, out0 + tread * (i + 1), col);
}

/** A downpipe on wall w at a, from y0 up to y1. */
export function downpipe(w: Wall, a: number, y0: number, y1: number, col: Color) {
    w.block(a - 0.05, a + 0.05, y0, y1, 0.06, 0.16, col);
}

/** An outdoor spiral stair round a pole at (cu, cv): treads from y0 up to y1, turning `turns`. */
export function spiralStair(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y0: number, y1: number, col: Color, turns = 2.5, start = 0) {
    const rise = 0.19, n = Math.max(4, Math.round((y1 - y0) / rise)), step = (turns * Math.PI * 2) / n;
    frameBox(m, f, cu - 0.07, cu + 0.07, cv - 0.07, cv + 0.07, y0, y1 + 1.0, col);
    for (let i = 0; i < n; i++) {
        const t0 = start + i * step, t1 = t0 + step * 1.1, y = y0 + (i + 1) * ((y1 - y0) / n);
        const P = (t: number, rr: number, yy: number): V3 => f.P(cu + rr * Math.cos(t), cv + rr * Math.sin(t), yy);
        m.tri(P(t0, 0.08, y), P(t1, r, y), P(t0, r, y), col, [0, 1, 0]);
        m.tri(P(t0, 0.08, y), P(t1, 0.08, y), P(t1, r, y), col, [0, 1, 0]);
        m.quad(P(t0, r, y - 0.04), P(t1, r, y - 0.04), P(t1, r, y), P(t0, r, y), col, f.N(Math.cos(t0), Math.sin(t0), 0));
        // a baluster at the outer edge, and a piece of the handrail
        const bu = cu + (r - 0.03) * Math.cos(t0), bv = cv + (r - 0.03) * Math.sin(t0);
        frameBox(m, f, bu - 0.015, bu + 0.015, bv - 0.015, bv + 0.015, y, y + 0.95, col);
        const yn = y + (y1 - y0) / n;
        m.quad(P(t0, r - 0.01, y + 0.92), P(t1, r - 0.01, yn + 0.92), P(t1, r - 0.01, yn + 0.97), P(t0, r - 0.01, y + 0.97), col, f.N(Math.cos(t0), Math.sin(t0), 0));
    }
}

/** A cylinder band (open), for rounded glass towers: from y0 to y1 between angles t0 and t1. */
export function cylinder(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y0: number, y1: number, t0: number, t1: number, col: Color, n = 16) {
    for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n, am = (a + b) / 2;
        const P = (t: number, y: number): V3 => f.P(cu + r * Math.cos(t), cv + r * Math.sin(t), y);
        m.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), col, f.N(Math.cos(am), Math.sin(am), 0));
    }
}

/** A flat disc (fan) at height y, for the roof of a round tower. */
export function disc(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, r: number, y: number, t0: number, t1: number, col: Color, n = 16) {
    for (let i = 0; i < n; i++) {
        const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n;
        m.tri(f.P(cu, cv, y), f.P(cu + r * Math.cos(b), cv + r * Math.sin(b), y), f.P(cu + r * Math.cos(a), cv + r * Math.sin(a), y), col, [0, 1, 0]);
        m.tri(f.P(cu, cv, y), f.P(cu + r * Math.cos(a), cv + r * Math.sin(a), y), f.P(cu + r * Math.cos(b), cv + r * Math.sin(b), y), col, [0, 1, 0]);
    }
}

/** The outline of a generated footprint in a building's frame (u, v), wound so that each edge's left normal points out. */
export function footprintUV(g: { footprint: [number, number][]; obb: { cx: number; cz: number; angle: number } }) {
    const { cx, cz, angle } = g.obb, c = Math.cos(angle), s = Math.sin(angle);
    let ring = g.footprint.map(([x, z]) => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c] as [number, number]);
    const last = ring[ring.length - 1];
    if (ring.length > 2 && last[0] === ring[0][0] && last[1] === ring[0][1]) ring = ring.slice(0, -1);
    let area = 0;
    for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area > 0) ring.reverse();
    // drop corners that barely turn (under ~3°), so a straight front is one wall
    for (let i = 0; i < ring.length && ring.length > 3;) {
        const p = ring[(i + ring.length - 1) % ring.length], q = ring[i], r = ring[(i + 1) % ring.length];
        const ax = q[0] - p[0], az = q[1] - p[1], bx = r[0] - q[0], bz = r[1] - q[1];
        const sin = (ax * bz - az * bx) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), cos = ax * bx + az * bz;
        if (Math.abs(sin) < 0.05 && cos > 0) ring.splice(i, 1); else i++;
    }
    return ring;
}

/** A flat roof slab over a ring (u, v), overhanging by `over`: top, soffit and fascia. */
export function flatRoof(m: MeshBuilder, f: LocalFrame, ring: [number, number][], top: number, over: number, thick: number, colour: Color, under: Color, fascia: Color) {
    const N = ring.length;
    const nrm = (i: number): [number, number] => { const p = ring[i], q = ring[(i + 1) % N]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    const off = ring.map((p, i) => {
        const n0 = nrm((i + N - 1) % N), n1 = nrm(i);
        const k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
        const d = k > 0.2 ? over / k : over;
        return [p[0] + (n0[0] + n1[0]) * d, p[1] + (n0[1] + n1[1]) * d] as [number, number];
    });
    const P = (i: number, yy: number): V3 => f.P(off[i][0], off[i][1], yy);
    const tris = ShapeUtils.triangulateShape(off.map(([u, v]) => new Vector2(u, v)), []);
    for (const [a, b, c] of tris) {
        for (const [q, r] of [[b, c], [c, b]]) {
            m.tri(P(a, top + thick), P(q, top + thick), P(r, top + thick), colour, [0, 1, 0]);
            m.tri(P(a, top), P(q, top), P(r, top), under, [0, -1, 0]);
        }
    }
    for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, n = nrm(i);
        m.quad(P(i, top - 0.04), P(j, top - 0.04), P(j, top + thick + 0.03), P(i, top + thick + 0.03), fascia, f.N(n[0], n[1], 0));
    }
}

export type ShopfrontOptions = {
    /** shop floor level, glazing top, fascia band bottom and top */
    y0: number; glassTop: number; band0: number; band1: number;
    frame: Color; band: Color; panel: Color;
    /** glazing bay width, door positions (a) */
    bay?: number; doors?: number[];
    /** pilasters between bays: plain, or a wooden lattice */
    pilaster?: { width: number; colour: Color; lattice?: Color };
    /** the fascia band stands out by this much (a box canopy) */
    bandOut?: number;
};

/**
 * A shopfront along wall w from a0 to a1: glazed bays in dark frames with pilasters between them,
 * glazed doors, a stall riser, and a fascia band above (signs go on it, see Signs).
 */
export function shopfront(m: MeshBuilder, w: Wall, a0: number, a1: number, o: ShopfrontOptions) {
    const bay = o.bay ?? 2.4, pw = o.pilaster?.width ?? 0.12;
    const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
        const g0 = a0 + i * b + pw / 2, g1 = a0 + (i + 1) * b - pw / 2, mid = (g0 + g1) / 2;
        const door = (o.doors ?? []).find((d) => d > g0 && d < g1);
        if (door !== undefined) {
            w.door(door, o.y0, Math.min(1.6, g1 - g0 - 0.1), Math.min(2.3, o.glassTop - o.y0), { colour: o.frame, casing: o.frame, glazed: 0.85, sash: o.frame, crown: false });
            continue;
        }
        w.holes.push([g0, g1, o.y0 + 0.4, o.glassTop]);
        w.pane(g0, g1, o.y0 + 0.4, o.glassTop, -0.08, 0.15 + (i % 3) * 0.12);
        w.block(g0, g1, o.y0 + 0.36, o.y0 + 0.42, -0.08, 0.04, o.frame);
        w.block(g0, g1, o.glassTop - 0.03, o.glassTop + 0.03, -0.08, 0.03, o.frame);
        w.block(mid - 0.02, mid + 0.02, o.y0 + 0.4, o.glassTop, -0.07, -0.03, o.frame);
        w.block(g0, g1, o.y0 - 0.2, o.y0 + 0.36, 0, 0.02, o.panel);
    }
    // pilasters: plain, or framed with a diagonal wooden lattice
    for (let i = 0; i <= n; i++) {
        const a = a0 + i * b, p0 = Math.max(a0, a - pw / 2), p1 = Math.min(a1, a + pw / 2);
        const pc = o.pilaster?.colour ?? o.frame;
        w.block(p0, p1, o.y0 - 0.2, o.band0, 0, 0.06, pc);
        if (o.pilaster?.lattice && p1 - p0 > 0.3) latticeRail(m, w, (p0 + p1) / 2, o.y0 + 0.1, p1 - p0 - 0.08, o.band0 - o.y0 - 0.2, o.pilaster.lattice, 0.07);
    }
    w.block(a0, a1, o.glassTop, o.band0, 0, 0.03, o.panel);
    const out = o.bandOut ?? 0.25;
    w.block(a0 - 0.05, a1 + 0.05, o.band0, o.band1, 0, out, o.band);
}

type UV = readonly [number, number];

/**
 * One face of a mansard: a steep slope from the wall line p0→p1 at y0 up to the set-back line
 * q0→q1 at y1. With `seam`, standing seams run up the slope every 0.5 m.
 */
export function mansardFace(m: MeshBuilder, f: LocalFrame, p0: UV, p1: UV, q0: UV, q1: UV, y0: number, y1: number, colour: Color, seam?: Color) {
    const du = p1[0] - p0[0], dv = p1[1] - p0[1], L = Math.hypot(du, dv) || 1;
    const n: UV = [-dv / L, du / L];                       // outward, as for a wall running p0→p1 left to right seen from outside
    const d = Math.hypot(q0[0] - p0[0], q0[1] - p0[1]);
    const nrm = f.N(n[0] * (y1 - y0), n[1] * (y1 - y0), d);
    m.quad(f.P(p0[0], p0[1], y0), f.P(p1[0], p1[1], y0), f.P(q1[0], q1[1], y1), f.P(q0[0], q0[1], y1), colour, nrm);
    m.quad(f.P(p1[0], p1[1], y0), f.P(p0[0], p0[1], y0), f.P(q0[0], q0[1], y1), f.P(q1[0], q1[1], y1), colour, [-nrm[0], -nrm[1], -nrm[2]]);
    if (!seam) return;
    const lerp = (a: UV, b: UV, t: number): UV => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const n0 = Math.floor(L / 0.5);
    for (let i = 1; i < n0; i++) {
        const t = i / n0, a = lerp(p0, p1, t), b = lerp(q0, q1, t), w = 0.012 / L, o = 0.02;
        const a2 = lerp(p0, p1, t + w), b2 = lerp(q0, q1, t + w);
        m.quad(f.P(a[0] + n[0] * o, a[1] + n[1] * o, y0), f.P(a2[0] + n[0] * o, a2[1] + n[1] * o, y0), f.P(b2[0] + n[0] * o, b2[1] + n[1] * o, y1), f.P(b[0] + n[0] * o, b[1] + n[1] * o, y1), seam, nrm);
    }
}

/**
 * A box dormer standing on a mansard face: its front wall (returned, with a window to add) is
 * `front` in from the wall line, from y0 up to y0 + h, `wd` wide centred at a on the wall w; flat top
 * reaching back to the slope; cheeks down to the slope. k = rise per metre of the slope.
 */
export function boxDormer(m: MeshBuilder, f: LocalFrame, w: Wall, a: number, wd: number, y0: number, h: number, k: number, front: number, wallCol: Color, roofCol: Color) {
    const back = front + h / k + 0.1;
    const fw = new TileWall(m, f, ...w.uv(a - wd / 2, -front), w.tu, w.tv, w.nu, w.nv, wd);
    fw.plain(0, wd, y0, y0 + h, wallCol);
    for (const s of [0, wd]) {
        const [u0, v0] = fw.uv(s, 0), [u1, v1] = fw.uv(s, -(back - front));
        const side = f.N(s === 0 ? -w.tu : w.tu, s === 0 ? -w.tv : w.tv, 0);
        m.tri(f.P(u0, v0, y0), f.P(u0, v0, y0 + h), f.P(u1, v1, y0 + h), wallCol, side);
        m.tri(f.P(u0, v0, y0 + h), f.P(u0, v0, y0), f.P(u1, v1, y0 + h), wallCol, [-side[0], -side[1], -side[2]]);
    }
    const P = (s: number, o: number, yy: number) => fw.at(s, yy, o);
    m.quad(P(-0.08, 0.12, y0 + h + 0.1), P(wd + 0.08, 0.12, y0 + h + 0.1), P(wd + 0.08, -(back - front), y0 + h + 0.1), P(-0.08, -(back - front), y0 + h + 0.1), roofCol, [0, 1, 0]);
    fw.block(-0.08, wd + 0.08, y0 + h, y0 + h + 0.1, 0, 0.12, roofCol);
    return fw;
}

/** A square frustum centred at (cu, cv), side s0 at y0 narrowing (or widening) to s1 at y1, turned by `turn`. */
export function frustum(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, s0: number, s1: number, y0: number, y1: number, col: Color, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const corner = (i: number, h: number): [number, number] => {
        const x = (i === 0 || i === 3 ? -1 : 1) * h / 2, z = (i < 2 ? -1 : 1) * h / 2;
        return [cu + x * c - z * s, cv + x * s + z * c];
    };
    for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a0 = corner(i, s0), b0 = corner(j, s0), a1 = corner(i, s1), b1 = corner(j, s1);
        const mu = (a0[0] + b0[0]) / 2 - cu, mv = (a0[1] + b0[1]) / 2 - cv, ml = Math.hypot(mu, mv) || 1;
        const nrm = f.N(mu / ml * (y1 - y0), mv / ml * (y1 - y0), (s0 - s1) / 2);
        m.quad(f.P(...a0, y0), f.P(...b0, y0), f.P(...b1, y1), f.P(...a1, y1), col, nrm);
        m.quad(f.P(...b0, y0), f.P(...a0, y0), f.P(...a1, y1), f.P(...b1, y1), col, [-nrm[0], -nrm[1], -nrm[2]]);
    }
}

/** One wall per edge of a ring from footprintUV (each facing out), so a building's walls follow its footprint. */
export function ringWalls(m: MeshBuilder, f: LocalFrame, ring: [number, number][]) {
    return ring.map((p, i) => {
        const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
        return new TileWall(m, f, p[0], p[1], tu, tv, -tv, tu, L);
    });
}

/** A half disc (or any fan) drawn on a wall's face: centre at a, y; angles from t0 to t1 (0 = along the wall, π/2 = up). */
export function wallFan(w: Wall, a: number, y: number, r: number, t0: number, t1: number, out: number, col: Color, n = 12) {
    for (let i = 0; i < n; i++) {
        const p = t0 + ((t1 - t0) * i) / n, q = t0 + ((t1 - t0) * (i + 1)) / n;
        w.m.tri(w.at(a, y, out), w.at(a + r * Math.cos(p), y + r * Math.sin(p), out), w.at(a + r * Math.cos(q), y + r * Math.sin(q), out), col, w.n);
    }
}

/** A window with a round head: the rectangular window, then a glazed half-round fanlight in a casing above it. */
export function archWindow(w: Wall, a: number, y: number, wd: number, h: number, o: WindowOptions, casing: Color, glass: Color, sill?: Color) {
    if (sill) windowWithSill(w, a, y, wd, h, o, sill); else w.window(a, y, wd, h, o);
    const top = y + h, r = wd / 2;
    wallFan(w, a, top, r + 0.09, 0, Math.PI, 0.02, casing);
    wallFan(w, a, top, r - 0.03, 0, Math.PI, 0.03, glass);
    w.block(a - 0.025, a + 0.025, top, top + r - 0.04, 0.03, 0.045, casing);
}

/** The part of a ring (u, v) between u0 and u1: for giving each house on one footprint its own roof. */
export function clipU(ring: [number, number][], u0: number, u1: number) {
    const clip = (pts: [number, number][], keep: (p: [number, number]) => boolean, cut: (p: [number, number], q: [number, number]) => [number, number]) => {
        const out: [number, number][] = [];
        for (let i = 0; i < pts.length; i++) {
            const p = pts[i], q = pts[(i + 1) % pts.length];
            if (keep(p)) out.push(p);
            if (keep(p) !== keep(q)) out.push(cut(p, q));
        }
        return out;
    };
    const at = (u: number) => (p: [number, number], q: [number, number]): [number, number] => [u, p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0])];
    return clip(clip(ring, (p) => p[0] >= u0, at(u0)), (p) => p[0] <= u1, at(u1));
}

/** A sloping fabric awning over an opening on wall w: from the wall at yTop out to `depth`, dropping by `drop`, with a valance. */
export function awning(m: MeshBuilder, w: Wall, a: number, wd: number, yTop: number, colour: Color, depth = 1.2, drop = 0.5, valance = 0.25) {
    const P = (aa: number, o: number, yy: number) => w.at(aa, yy, o);
    const a0 = a - wd / 2, a1 = a + wd / 2, y1 = yTop - drop;
    m.quad(P(a0, 0.05, yTop), P(a1, 0.05, yTop), P(a1, depth, y1), P(a0, depth, y1), colour, w.n);
    m.quad(P(a1, 0.05, yTop), P(a0, 0.05, yTop), P(a0, depth, y1), P(a1, depth, y1), colour, [0, -1, 0]);
    w.block(a0, a1, y1 - valance, y1, depth - 0.04, depth, colour);
    for (const e of [a0, a1]) m.tri(P(e, 0.05, yTop), P(e, depth, y1), P(e, 0.05, y1), colour, w.n);
}

/** A corrugated metal canopy along wall w from a0 to a1 at height y, `depth` out, with a fascia. */
export function canopy(m: MeshBuilder, w: Wall, a0: number, a1: number, y: number, depth: number, colour: Color, rib: Color) {
    w.block(a0, a1, y, y + 0.08, 0, depth, colour);
    w.block(a0, a1, y - 0.12, y + 0.14, depth - 0.05, depth, colour);
    for (let a = a0 + 0.15; a < a1; a += 0.3) w.block(a - 0.03, a + 0.03, y + 0.08, y + 0.11, 0.05, depth - 0.05, rib);
}

/** A plain railing along wall w from a0 to a1, `out` in front: posts, balusters every `gap`, and a top rail. */
export function barRail(w: Wall, a0: number, a1: number, y: number, h: number, out: number, col: Color, gap = 0.12, post = 1.2) {
    w.block(a0, a1, y + h - 0.04, y + h, out - 0.03, out + 0.03, col);
    w.block(a0, a1, y + 0.08, y + 0.11, out - 0.015, out + 0.015, col);
    for (let a = a0; a <= a1 + 1e-6; a += gap) w.block(a - 0.008, a + 0.008, y + 0.08, y + h, out - 0.008, out + 0.008, col);
    for (let a = a0; a <= a1 + 1e-6; a += post) w.block(a - 0.025, a + 0.025, y, y + h, out - 0.025, out + 0.025, col);
}

/**
 * A curved, scalloped gable rising above a wall's eave (the late-1800s brick style): a centre half
 * round between two smaller ones, each with a coping ring, and piers at its ends. Centred at a on
 * wall w, standing on `top`, `wd` wide; drawn on the wall's face (out = 0).
 */
export function scallopGable(m: MeshBuilder, f: LocalFrame, w: Wall, a: number, top: number, wd: number, col: Color, coping: Color) {
    const r = Math.min(1.15, wd / 4), rs = r * 0.52, side = wd / 2 - rs - 0.15;
    w.block(a - wd / 2, a + wd / 2, top - 0.6, top, 0, 0.002, col);
    wallFan(w, a, top, r, 0, Math.PI, 0, col, 16);
    wallFan(w, a, top, r + 0.12, 0, Math.PI, -0.01, coping, 16);
    for (const s of [-1, 1]) {
        wallFan(w, a + s * side, top, rs, 0, Math.PI, 0, col, 10);
        wallFan(w, a + s * side, top, rs + 0.1, 0, Math.PI, -0.01, coping, 10);
        const [pu, pv] = w.uv(a + s * (wd / 2 - 0.05), -0.12);
        frameBox(m, f, pu - 0.12, pu + 0.12, pv - 0.12, pv + 0.12, top - 0.5, top + 0.45, coping);
    }
    // the coping's back: the gable has some thickness
    w.block(a - r, a + r, top, top + 0.02, -0.3, 0, coping);
}

/**
 * A recessed entrance: cuts [a0, a1] x [y0, y1] out of wall w and builds the recess behind it, with
 * a back wall `depth` deep, side cheeks, a ceiling and a floor. Returns the back wall (a runs the
 * same way as w's, from a0) so a door can go on it; call its done() after.
 */
export function recess(m: MeshBuilder, f: LocalFrame, w: Wall, a0: number, a1: number, y0: number, y1: number, depth: number, wallCol: Color, floorCol: Color) {
    w.holes.push([a0, a1, y0, y1]);
    const back = new TileWall(m, f, ...w.uv(a0, -depth), w.tu, w.tv, w.nu, w.nv, a1 - a0);
    back.plain(0, a1 - a0, y0, y1, wallCol);
    w.block(a0, a0 + 0.04, y0, y1, -depth, 0, wallCol);
    w.block(a1 - 0.04, a1, y0, y1, -depth, 0, wallCol);
    w.block(a0, a1, y1 - 0.04, y1, -depth, 0, wallCol);
    w.block(a0, a1, y0 - 0.1, y0, -depth, 0, floorCol);
    return back;
}

/**
 * The roof of the square's kiosk pavilions: a flat roof behind a deep eave, with low pyramid roofs
 * rising from it, each topped by a capped vent stack. `pyramids` gives each one's centre (u, v)
 * and half width.
 */
export function pavilionRoof(m: MeshBuilder, f: LocalFrame, ring: [number, number][], e: number, pyramids: readonly (readonly [number, number, number])[], colour: Color, eave: Color) {
    flatRoof(m, f, ring, e, 0.75, 0.3, colour, eave, eave);
    for (const [cu, cv, W] of pyramids) {
        const top = e + 0.3 + W * 0.6;
        hipRoof(m, f.sub(cu, cv, 0), { u0: -W, u1: W, W, eave: e + 0.3, ridge: top, over: 0.1, thick: 0.1, colour, under: colour, fascia: colour });
        frameBox(m, f, cu - 0.4, cu + 0.4, cv - 0.4, cv + 0.4, top - 0.4, top + 0.55, colour);
        frameBox(m, f, cu - 0.48, cu + 0.48, cv - 0.48, cv + 0.48, top + 0.55, top + 0.65, colour);
    }
}

export type OutbuildingOptions = {
    /** wall height above the floor level y0, and the roof pitch (rise per run) */
    eave: number; pitch: number;
    wall: Color; trim: Color; roof: Color; plinth: Color;
    /** standing boards (a wooden shed) or plain render */
    boards?: boolean;
    /** hipped instead of gabled */
    hip?: boolean;
};

/**
 * A small outbuilding (shed, garage, bike store, utility house) on a near-rectangular footprint:
 * walls of boards or render with corner trims, and a gable or hip roof whose ridge runs along the
 * longer side. Returns the walls (add doors and windows, then call done() on each), the eave and
 * ridge heights, and the gable-end walls.
 */
export function outbuilding(m: MeshBuilder, f: LocalFrame, ring: [number, number][], y0: number, low: number, o: OutbuildingOptions) {
    const walls = ringWalls(m, f, ring);
    const e = y0 + o.eave;
    for (const w of walls) {
        w.plain(0, w.len, low, y0 + 0.15, o.plinth);
        if (o.boards) w.boards(0, w.len, y0 + 0.15, e, o.wall, 0.5); else w.plain(0, w.len, y0 + 0.15, e, o.wall);
        for (const a of [0, w.len - 0.12]) w.block(a, a + 0.12, y0 + 0.15, e, 0, 0.04, o.trim);
    }
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const alongU = u1 - u0 >= v1 - v0;
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const half = alongU ? (u1 - u0) / 2 : (v1 - v0) / 2, W = alongU ? (v1 - v0) / 2 : (u1 - u0) / 2;
    const ridge = e + W * o.pitch;
    const rf = f.sub(cu, cv, alongU ? 0 : Math.PI / 2);
    const roof = { u0: -half, u1: half, W, eave: e, ridge, over: 0.3, thick: 0.12, colour: o.roof, under: o.trim, fascia: o.trim };
    if (o.hip) hipRoof(m, rf, roof); else gableRoof(m, rf, { ...roof, gableOver: [0.25, 0.25] });
    // the gable ends: the walls facing along the ridge
    const ends = walls.filter((w) => Math.abs(alongU ? w.nu : w.nv) > 0.9);
    if (!o.hip) for (const w of ends) {
        if (o.boards) w.gable(0, w.len, e, w.len / 2, ridge, o.wall, 0.5);
        else m.tri(w.at(0, e, 0.002), w.at(w.len, e, 0.002), w.at(w.len / 2, ridge, 0.002), o.wall, w.n);
    }
    return { walls, e, ridge, ends, sides: walls.filter((w) => !ends.includes(w)) };
}
