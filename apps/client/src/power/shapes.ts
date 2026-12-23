// What the power lines are drawn with (lines.ts): a steel portal of two lattice legs, two poles with a beam and a cross, a pole with its arm; far off a few boxes
// each. The wires are lines a pixel wide, as the railway's.
import { Color } from 'three';
import type { MeshBuilder } from '@elmhood/town-kit';
import { along, held, SIZE, type Piece, type Stand, type Vec } from './lines.ts';

const STEEL = new Color('#8d9396'), WOOD = new Color('#6b5a49'), WOOD_TOP = new Color('#7b6a58'), GLASS = new Color('#5d6b68');
/** So far down in the ground (m): the far ground it was measured on isn't quite the near one. */
const FOOT = 1.6;

/** A bar from a to b, four-sided and `w` thick, narrower at b with `w1`. */
function bar(m: MeshBuilder, a: Vec, b: Vec, w: number, c: Color, w1 = w) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((v) => v / l) as Vec;
    // (across it: level, and the third way)
    const n = Math.hypot(u[0], u[2]), s: Vec = n > 0.02 ? [-u[2] / n, 0, u[0] / n] : [1, 0, 0], t: Vec = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    const at = (p: Vec, i: number, j: number, h: number): Vec => [p[0] + (s[0] * i + t[0] * j) * h, p[1] + (s[1] * i + t[1] * j) * h, p[2] + (s[2] * i + t[2] * j) * h];
    for (const [i, j, k, q] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]] as const) m.quad(at(a, i, j, w / 2), at(a, k, q, w / 2), at(b, k, q, w1 / 2), at(b, i, j, w1 / 2), c, at([0, 0, 0], i + k, j + q, 1));
}
/** A place at a stand: `u` across the line, `v` along it, `y` over the ground. */
const placed = (s: Stand) => (u: number, y: number, v = 0): Vec => [s.x + s.ax * u - s.az * v, s.y + y, s.z + s.az * u + s.ax * v];

/** A lattice from p to q, `w` wide: four bars at its corners and one zigzag on each side. `side`, `other`: which ways its corners lie. */
function lattice(m: MeshBuilder, p: Vec, q: Vec, side: Vec, other: Vec, w: number, n: number) {
    const at = (f: number, i: number, j: number): Vec => [0, 1, 2].map((k) => p[k]! + (q[k]! - p[k]!) * f + (side[k]! * i + other[k]! * j) * w / 2) as Vec, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (const [i, j] of corners) bar(m, at(0, i, j), at(1, i, j), 0.09, STEEL);
    for (let k = 0; k < 4; k++) {
        const c = corners[k]!, d = corners[(k + 1) % 4]!, mid = at(0.5, 0, 0), o = at(0.5, c[0] + d[0], c[1] + d[1]).map((v, x) => v - mid[x]!) as Vec, back = o.map((v) => -v) as Vec, h = 0.028;
        for (let i = 0; i < n; i++) {
            const [e, f] = i % 2 ? [d, c] : [c, d], a = at(i / n, e[0], e[1]), b = at((i + 1) / n, f[0], f[1]), up = [q[0] - p[0], q[1] - p[1], q[2] - p[2]].map((v) => (v / Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])) * h) as Vec;
            const l = (z: Vec, s: number): Vec => [z[0] + up[0] * s, z[1] + up[1] * s, z[2] + up[2] * s];
            for (const out of [o, back]) m.quad(l(a, -1), l(b, -1), l(b, 1), l(a, 1), STEEL, out);
        }
    }
}

/** `near`: with its lattice, arms and insulators. */
export function drawStand(m: MeshBuilder, s: Stand, near: boolean) {
    const P = placed(s), { beam, apart } = SIZE[s.what], U: Vec = [s.ax, 0, s.az], V: Vec = [-s.az, 0, s.ax], Y: Vec = [0, 1, 0];
    if (s.what === 'mast') {
        // (its legs stand between the wires)
        const leg = apart / 2, end = apart + 1.2;
        if (near) {
            for (const k of [-1, 1]) lattice(m, P(leg * k, -FOOT), P(leg * k, beam), U, V, 0.62, 10);
            lattice(m, P(-end, beam), P(end, beam), Y, V, 0.62, 8);
            for (const k of [-1, 0, 1]) bar(m, P(apart * k, beam - 0.2), held(s, k), 0.16, GLASS);
        } else {
            for (const k of [-1, 1]) bar(m, P(leg * k, -FOOT), P(leg * k, beam), 0.42, STEEL);
            bar(m, P(-end, beam), P(end, beam), 0.42, STEEL);
        }
    } else if (s.what === 'frame') {
        const leg = apart / 2, end = apart + 0.7;
        for (const k of [-1, 1]) bar(m, P(leg * k, -FOOT), P(leg * k, beam + 0.6), 0.34, WOOD, 0.24);
        bar(m, P(-end, beam), P(end, beam), 0.24, WOOD_TOP);
        if (near) {
            for (const k of [-1, 1]) bar(m, P(leg * k, beam - 6, 0.16 * k), P(-leg * k, beam - 1.4, 0.16 * k), 0.12, WOOD_TOP);
            for (const k of [-1, 0, 1]) bar(m, P(apart * k, beam - 0.1), held(s, k), 0.14, GLASS);
        }
    } else {
        bar(m, P(0, -FOOT), P(0, beam + 0.1), 0.28, WOOD, 0.19);
        bar(m, P(-apart - 0.15, beam - 0.05, 0.14), P(apart + 0.15, beam - 0.05, 0.14), 0.11, WOOD_TOP);
        if (near) for (const k of [-1, 0, 1]) bar(m, P(apart * k, beam, 0.02), held(s, k), 0.08, GLASS);
    }
}

/** The wires of a piece as pairs of points, in so many straight parts each. */
export function wires(p: Piece, near: boolean, out: number[]) {
    const n = near ? 12 : 5;
    for (const s of p.spans) for (let i = 0; i < n; i++) out.push(...along(s, i / n), ...along(s, (i + 1) / n));
}
