// What stands round Blåljushuset, drawn in world metres on the ground (G gives the ground's height):
// paved slabs, painted lines, fences and gates, flag poles, bollards and lamp posts.
import { Color } from 'three';
import { frameBox, LocalFrame, type MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { XZ } from './plan.ts';

export type Ground = (x: number, z: number) => number;

/** Both faces of a quad (a thin thing seen from either side). */
export function two(m: MeshBuilder, a: V3, b: V3, c: V3, d: V3, col: Color) {
    m.quad(a, b, c, d, col);
    m.quad(d, c, b, a, col);
}

/** A box standing at world (x, z), turned by yaw, w along and d across, from absolute y0 to y1. */
export function box(m: MeshBuilder, x: number, z: number, yaw: number, w: number, d: number, y0: number, y1: number, col: Color) {
    frameBox(m, new LocalFrame(x, z, yaw, 0), -w / 2, w / 2, -d / 2, d / 2, y0, y1, col);
}

/** A box along a run from p to q (world), `w` wide, from y0 to y1 above the ground at each end. */
export function run(m: MeshBuilder, G: Ground, p: XZ, q: XZ, w: number, y0: number, y1: number, col: Color) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, yaw = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const f = new LocalFrame((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, yaw, 0);
    const ya = G(...p), yb = G(...q);
    const P = (u: number, v: number, y: number): V3 => { const [x, , z] = f.P(u, v, 0); return [x, y + ya + ((yb - ya) * (u + L / 2)) / L, z]; };
    const a = -L / 2, b = L / 2, v0 = -w / 2, v1 = w / 2;
    m.quad(P(a, v0, y1), P(b, v0, y1), P(b, v1, y1), P(a, v1, y1), col, [0, 1, 0]);
    m.quad(P(a, v0, y0), P(b, v0, y0), P(b, v0, y1), P(a, v0, y1), col, f.N(0, -1, 0));
    m.quad(P(a, v1, y0), P(b, v1, y0), P(b, v1, y1), P(a, v1, y1), col, f.N(0, 1, 0));
    m.quad(P(a, v0, y0), P(a, v1, y0), P(a, v1, y1), P(a, v0, y1), col, f.N(-1, 0, 0));
    m.quad(P(b, v0, y0), P(b, v1, y0), P(b, v1, y1), P(b, v0, y1), col, f.N(1, 0, 0));
}

/** A paved slab over four corners (world), lifted off the ground and following it, with a kerb edge round it. */
export function slab(m: MeshBuilder, G: Ground, c: XZ[], lift: number, col: Color, step = 3, edge = 0.25) {
    const [a, b, cc, d] = c;
    const nu = Math.max(1, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(cc[0] - d[0], cc[1] - d[1])) / step));
    const nv = Math.max(1, Math.ceil(Math.max(Math.hypot(d[0] - a[0], d[1] - a[1]), Math.hypot(cc[0] - b[0], cc[1] - b[1])) / step));
    const at = (i: number, j: number): V3 => {
        const s = i / nu, t = j / nv;
        const x = (1 - t) * ((1 - s) * a[0] + s * b[0]) + t * ((1 - s) * d[0] + s * cc[0]);
        const z = (1 - t) * ((1 - s) * a[1] + s * b[1]) + t * ((1 - s) * d[1] + s * cc[1]);
        return [x, G(x, z) + lift, z];
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), col, [0, 1, 0]);
    const down = (p: V3): V3 => [p[0], p[1] - lift - edge, p[2]];
    const ring: [number, number][] = [];
    for (let i = 0; i < nu; i++) ring.push([i, 0]);
    for (let j = 0; j < nv; j++) ring.push([nu, j]);
    for (let i = nu; i > 0; i--) ring.push([i, nv]);
    for (let j = nv; j > 0; j--) ring.push([0, j]);
    const mid = at(nu / 2, nv / 2);
    for (let k = 0; k < ring.length; k++) {
        const p = at(...ring[k]), q = at(...ring[(k + 1) % ring.length]);
        const out: V3 = [(p[0] + q[0]) / 2 - mid[0], 0, (p[2] + q[2]) / 2 - mid[2]];
        m.quad(p, q, down(q), down(p), col.clone().multiplyScalar(0.85), out);
    }
}

/** A painted line from p to q on the ground, w wide. */
export function line(m: MeshBuilder, G: Ground, p: XZ, q: XZ, w: number, lift: number, col: Color) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = Math.max(1, Math.ceil(L / 2.5));
    const ox = (-(q[1] - p[1]) / L) * (w / 2), oz = ((q[0] - p[0]) / L) * (w / 2);
    const at = (i: number, s: number): V3 => { const x = p[0] + ((q[0] - p[0]) * i) / n + ox * s, z = p[1] + ((q[1] - p[1]) * i) / n + oz * s; return [x, G(x, z) + lift, z]; };
    for (let i = 0; i < n; i++) m.quad(at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1), col, [0, 1, 0]);
}

/** A mesh fence from p to q: posts every 2.5 m, top and bottom rails, upright wires (both faces). */
export function fence(m: MeshBuilder, G: Ground, p: XZ, q: XZ, h: number, col: Color, wire = 0.1) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.05) return;
    const tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, yaw = Math.atan2(tz, tx);
    const posts = Math.max(1, Math.round(L / 2.5));
    for (let i = 0; i <= posts; i++) {
        const x = p[0] + (tx * L * i) / posts, z = p[1] + (tz * L * i) / posts, y = G(x, z);
        box(m, x, z, yaw, 0.06, 0.06, y - 0.3, y + h + 0.05, col);
    }
    run(m, G, p, q, 0.04, h - 0.04, h, col);
    run(m, G, p, q, 0.04, 0.05, 0.09, col);
    const n = Math.round(L / wire);
    for (let i = 0; i < n; i++) {
        const a = (L * (i + 0.5)) / n, x = p[0] + tx * a, z = p[1] + tz * a, y = G(x, z);
        two(m, [x - tx * 0.006, y + 0.05, z - tz * 0.006], [x + tx * 0.006, y + 0.05, z + tz * 0.006], [x + tx * 0.006, y + h, z + tz * 0.006], [x - tx * 0.006, y + h, z - tz * 0.006], col);
    }
    for (const yy of [h * 0.35, h * 0.68]) run(m, G, p, q, 0.012, yy, yy + 0.012, col);
}

/** A sliding gate from p to q: a frame, a diagonal brace and wires, on two wheels. */
export function gate(m: MeshBuilder, G: Ground, p: XZ, q: XZ, h: number, col: Color, frame: Color) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, yaw = Math.atan2(tz, tx);
    for (const t of [0, L]) { const x = p[0] + tx * t, z = p[1] + tz * t, y = G(x, z); box(m, x, z, yaw, 0.1, 0.1, y - 0.3, y + h + 0.1, frame); }
    run(m, G, p, q, 0.06, 0.08, 0.16, frame);
    run(m, G, p, q, 0.06, h - 0.08, h, frame);
    const ya = G(...p), yb = G(...q);
    const n = Math.round(L / 0.1);
    for (let i = 0; i < n; i++) {
        const a = (L * (i + 0.5)) / n, x = p[0] + tx * a, z = p[1] + tz * a, y = ya + ((yb - ya) * a) / L;
        two(m, [x - tx * 0.006, y + 0.16, z - tz * 0.006], [x + tx * 0.006, y + 0.16, z + tz * 0.006], [x + tx * 0.006, y + h - 0.08, z + tz * 0.006], [x - tx * 0.006, y + h - 0.08, z - tz * 0.006], col);
    }
    // the diagonal brace, and a red-and-white sign on it
    const d0: V3 = [p[0], ya + 0.16, p[1]], d1: V3 = [q[0], yb + h - 0.08, q[1]];
    const ox = -tz * 0.03, oz = tx * 0.03;
    two(m, [d0[0] - ox, d0[1], d0[2] - oz], [d0[0] + ox, d0[1] + 0.06, d0[2] + oz], [d1[0] + ox, d1[1] + 0.06, d1[2] + oz], [d1[0] - ox, d1[1], d1[2] - oz], frame);
    for (const t of [0.4, L - 0.4]) { const x = p[0] + tx * t, z = p[1] + tz * t; box(m, x, z, yaw, 0.18, 0.12, G(x, z) - 0.02, G(x, z) + 0.12, frame); }
}

const POLE = new Color('#e8e8e4'), BLUE = new Color('#006aa7'), YELLOW = new Color('#fecc00');

/** A white flag pole with a gilt knob; `flag`: the Swedish flag hoisted, else the long blue-and-yellow pennant (vimpel). */
export function flagPole(m: MeshBuilder, G: Ground, x: number, z: number, h: number, flag: boolean, wind: number) {
    const y = G(x, z);
    box(m, x, z, 0, 0.5, 0.5, y - 0.2, y + 0.12, new Color('#9a9894'));
    for (let k = 0; k < 4; k++) { const r = 0.07 - k * 0.012, y0 = y + (h * k) / 4, y1 = y + (h * (k + 1)) / 4; box(m, x, z, 0.4, r * 2, r * 2, y0, y1, POLE); box(m, x, z, 0.4 + Math.PI / 4, r * 2, r * 2, y0, y1, POLE); }
    box(m, x, z, 0, 0.14, 0.14, y + h, y + h + 0.14, new Color('#c9a43a'));
    // it flies down the wind, a little curved
    const dx = Math.cos(wind), dz = Math.sin(wind);
    const at = (s: number, yy: number, sway = 0): V3 => [x + dx * s - dz * sway, y + yy, z + dz * s + dx * sway];
    if (flag) {
        const W = 2.4, H = 1.5, top = h - 0.1, bot = top - H;
        const seg = 6;
        const sw = (s: number) => Math.sin((s / W) * Math.PI * 1.5) * 0.12;
        // the cross: a vertical bar 5/16 in, a horizontal one in the middle (5:2:9 by 4:2:4)
        const cross0 = (5 / 16) * W, cross1 = (7 / 16) * W, b0 = bot + H * 0.4, b1 = bot + H * 0.6;
        for (let i = 0; i < seg; i++) {
            const s0 = (W * i) / seg, s1 = (W * (i + 1)) / seg;
            const cut = [s0, s1, cross0, cross1].filter((v) => v >= s0 && v <= s1).sort((a, b) => a - b);
            for (let k = 0; k + 1 < cut.length; k++) {
                const a = cut[k], b = cut[k + 1];
                if (b - a < 1e-4) continue;
                const inBar = a >= cross0 - 1e-6 && b <= cross1 + 1e-6;
                if (inBar) two(m, at(a, bot, sw(a)), at(b, bot, sw(b)), at(b, top, sw(b)), at(a, top, sw(a)), YELLOW);
                else {
                    two(m, at(a, bot, sw(a)), at(b, bot, sw(b)), at(b, b0, sw(b)), at(a, b0, sw(a)), BLUE);
                    two(m, at(a, b0, sw(a)), at(b, b0, sw(b)), at(b, b1, sw(b)), at(a, b1, sw(a)), YELLOW);
                    two(m, at(a, b1, sw(a)), at(b, b1, sw(b)), at(b, top, sw(b)), at(a, top, sw(a)), BLUE);
                }
            }
        }
    } else {
        // the pennant: long, tapering to a split tail, blue with a yellow middle
        const L = h * 0.42, H = 0.42, top = h - 0.1, seg = 8;
        const sw = (s: number) => Math.sin((s / L) * Math.PI * 2) * 0.18 - (s / L) * 0.4;
        for (let i = 0; i < seg; i++) {
            const s0 = (L * i) / seg, s1 = (L * (i + 1)) / seg;
            const h0 = H * (1 - (0.7 * s0) / L), h1 = H * (1 - (0.7 * s1) / L);
            const d0 = (s0 / L) * 1.6, d1 = (s1 / L) * 1.6;   // it droops
            const yt0 = top - d0, yt1 = top - d1;
            two(m, at(s0, yt0 - h0, sw(s0)), at(s1, yt1 - h1, sw(s1)), at(s1, yt1 - h1 * 0.6, sw(s1)), at(s0, yt0 - h0 * 0.6, sw(s0)), BLUE);
            two(m, at(s0, yt0 - h0 * 0.6, sw(s0)), at(s1, yt1 - h1 * 0.6, sw(s1)), at(s1, yt1 - h1 * 0.4, sw(s1)), at(s0, yt0 - h0 * 0.4, sw(s0)), YELLOW);
            two(m, at(s0, yt0 - h0 * 0.4, sw(s0)), at(s1, yt1 - h1 * 0.4, sw(s1)), at(s1, yt1, sw(s1)), at(s0, yt0, sw(s0)), BLUE);
        }
    }
}

const BOLLARD = new Color('#f2c200'), BLACK = new Color('#1d1d1d');

/** A yellow steel bollard that keeps a wheel off a door frame, black-banded at the top. */
export function bollard(m: MeshBuilder, G: Ground, x: number, z: number, h = 1.1) {
    const y = G(x, z);
    box(m, x, z, 0.3, 0.16, 0.16, y - 0.2, y + h - 0.16, BOLLARD);
    box(m, x, z, 0.3 + Math.PI / 4, 0.16, 0.16, y - 0.2, y + h - 0.16, BOLLARD);
    box(m, x, z, 0.3, 0.165, 0.165, y + h - 0.16, y + h - 0.06, BLACK);
    box(m, x, z, 0.3, 0.16, 0.16, y + h - 0.06, y + h, BOLLARD);
}

/** A yard light: a grey mast with a flat LED head over `yaw`. Returns where its light comes from (absolute). */
export function yardLight(m: MeshBuilder, G: Ground, x: number, z: number, yaw: number, h = 6.5): V3 {
    const y = G(x, z), col = new Color('#6f7478');
    box(m, x, z, yaw, 0.4, 0.4, y - 0.2, y + 0.3, new Color('#8a8884'));
    box(m, x, z, yaw, 0.12, 0.12, y + 0.3, y + h, col);
    const hx = x + Math.cos(yaw) * 0.5, hz = z + Math.sin(yaw) * 0.5;
    box(m, (x + hx) / 2, (z + hz) / 2, yaw, 0.6, 0.06, y + h - 0.1, y + h - 0.04, col);
    box(m, hx, hz, yaw, 0.6, 0.3, y + h - 0.12, y + h - 0.02, col);
    box(m, hx, hz, yaw, 0.5, 0.22, y + h - 0.13, y + h - 0.12, new Color('#f4f1e2'));
    return [hx, y + h - 0.2, hz];
}
