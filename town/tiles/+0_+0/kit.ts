// Shared parts for the hand-detailed buildings of tile +0_+0. The wall class with the
// plain-surface fix (TileWall) and the text signs (Signs, badge) are the ones tile +0_+1 already
// uses; they are re-exported here so every building in this tile imports from one place.
// (Noted in the claim for a core agent: TileWall, Signs and the helpers below belong in
// @elmhood/town-kit.)
import { Color } from 'three';
import { LocalFrame, MeshBuilder, Wall, frameBox, type V3, type WindowOptions } from '@elmhood/town-kit';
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
