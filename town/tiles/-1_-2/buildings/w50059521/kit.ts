// Small solids in world coordinates for Lokstallarna's drawing and collider: boxes standing on the
// floor facing a direction, beams between two points, round things.
import type { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import type { XZ } from './ring.ts';

/** A box standing at (x, z) from y0 to y1, its front facing f (unit), w across and l along f. */
export function box(m: MeshBuilder, x: number, z: number, f: XZ, w: number, l: number, y0: number, y1: number, col: Color) {
    const a: XZ = [-f[1], f[0]];
    const P = (u: number, v: number, y: number): V3 => [x + a[0] * u + f[0] * v, y, z + a[1] * u + f[1] * v];
    const u = w / 2, v = l / 2;
    m.quad(P(-u, -v, y1), P(u, -v, y1), P(u, v, y1), P(-u, v, y1), col, [0, 1, 0]);
    m.quad(P(-u, -v, y0), P(u, -v, y0), P(u, v, y0), P(-u, v, y0), col, [0, -1, 0]);
    m.quad(P(-u, v, y0), P(u, v, y0), P(u, v, y1), P(-u, v, y1), col, [f[0], 0, f[1]]);
    m.quad(P(-u, -v, y0), P(u, -v, y0), P(u, -v, y1), P(-u, -v, y1), col, [-f[0], 0, -f[1]]);
    m.quad(P(u, -v, y0), P(u, v, y0), P(u, v, y1), P(u, -v, y1), col, [a[0], 0, a[1]]);
    m.quad(P(-u, -v, y0), P(-u, v, y0), P(-u, v, y1), P(-u, -v, y1), col, [-a[0], 0, -a[1]]);
}

/** The same box's frame, for placing parts on it: P(u across, v along the front, y). */
export function framed(x: number, z: number, f: XZ) {
    const a: XZ = [-f[1], f[0]];
    return (u: number, v: number, y: number): V3 => [x + a[0] * u + f[0] * v, y, z + a[1] * u + f[1] * v];
}

/** A beam from p to q (horizontal positions), its top at ya over p and yb over q, `t` thick across and `d` deep. */
export function beam(m: MeshBuilder, p: XZ, q: XZ, ya: number, yb: number, t: number, d: number, col: Color) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ax = (q[0] - p[0]) / L, az = (q[1] - p[1]) / L;
    const nx = -az * t / 2, nz = ax * t / 2;
    const A: V3 = [p[0] + nx, ya, p[1] + nz], B: V3 = [q[0] + nx, yb, q[1] + nz], C: V3 = [q[0] - nx, yb, q[1] - nz], D: V3 = [p[0] - nx, ya, p[1] - nz];
    const dn = (v: V3): V3 => [v[0], v[1] - d, v[2]];
    m.quad(A, B, C, D, col, [0, 1, 0]);
    m.quad(dn(A), dn(B), dn(C), dn(D), col, [0, -1, 0]);
    m.quad(A, B, dn(B), dn(A), col, [-az, 0, ax]);
    m.quad(D, C, dn(C), dn(D), col, [az, 0, -ax]);
    m.quad(A, D, dn(D), dn(A), col, [-ax, 0, -az]);
    m.quad(B, C, dn(C), dn(B), col, [ax, 0, az]);
}

/** A cylinder from a to b (any direction), radius r, with its ends closed. */
export function rod(m: MeshBuilder, a: V3, b: V3, r: number, col: Color, n = 12, caps = true) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(...d) || 1, k: V3 = [d[0] / L, d[1] / L, d[2] / L];
    // two unit vectors across the axis
    const h: V3 = Math.abs(k[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u: V3 = [k[1] * h[2] - k[2] * h[1], k[2] * h[0] - k[0] * h[2], k[0] * h[1] - k[1] * h[0]];
    const ul = Math.hypot(...u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v: V3 = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]];
    const at = (c: V3, t: number): V3 => {
        const cs = Math.cos(t) * r, sn = Math.sin(t) * r;
        return [c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn];
    };
    for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, tm = (t0 + t1) / 2;
        const o: V3 = [u[0] * Math.cos(tm) + v[0] * Math.sin(tm), u[1] * Math.cos(tm) + v[1] * Math.sin(tm), u[2] * Math.cos(tm) + v[2] * Math.sin(tm)];
        m.quad(at(a, t0), at(a, t1), at(b, t1), at(b, t0), col, o);
        if (caps) {
            m.tri(a, at(a, t0), at(a, t1), col, [-k[0], -k[1], -k[2]]);
            m.tri(b, at(b, t0), at(b, t1), col, k);
        }
    }
}

/** A flat ring (annulus) lying at height y round (x, z), from r0 to r1, facing up (or down). */
export function annulus(m: MeshBuilder, x: number, z: number, y: number, r0: number, r1: number, col: Color, n = 32, up = true) {
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
        const P = (r: number, t: number): V3 => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
        if (r0 <= 0) m.tri([x, y, z], P(r1, a), P(r1, b), col, [0, up ? 1 : -1, 0]);
        else m.quad(P(r0, a), P(r1, a), P(r1, b), P(r0, b), col, [0, up ? 1 : -1, 0]);
    }
}

/** A tube round (x, z): the wall of a cylinder from y0 to y1 at radius r, facing out (or in). */
export function drum(m: MeshBuilder, x: number, z: number, r: number, y0: number, y1: number, col: Color, n = 32, out = true) {
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, c = (a + b) / 2;
        const P = (t: number, y: number): V3 => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
        m.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), col, out ? [Math.cos(c), 0, Math.sin(c)] : [-Math.cos(c), 0, -Math.sin(c)]);
    }
}
