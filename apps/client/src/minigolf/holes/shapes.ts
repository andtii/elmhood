// Shapes the holes' data is made of (course.ts): points in a hole's frame, x to the right, y ahead.
import type { P2, P3 } from '../course.ts';

export const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** An arc of n + 1 points round (cx, cy) from angle a0 to a1 (radians, from +x towards +y). */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
};

/** The same, rising evenly from height z0 to z1: a slide round a tower, a bend of a loop. */
export const coil = (cx: number, cy: number, r: number, a0: number, a1: number, z0: number, z1: number, n: number): P3[] =>
    arc(cx, cy, r, a0, a1, n).map(([x, y], i) => [x, y, z0 + ((z1 - z0) * i) / n]);

/** A loop that stands up: its foot at (cx, cy) at the height `foot`, `r` its radius, entered and left along `yaw` (radians from +y towards +x).
 *  It goes `apart` metres to the right on its way round (below 0: to the left), so that its two legs stand beside each other at the foot. */
export const upright = (cx: number, cy: number, foot: number, r: number, yaw: number, apart = 0.32, n = 24): P3[] => {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return coil(0, foot + r, r, -Math.PI / 2, 1.5 * Math.PI, -apart / 2, apart / 2, n).map(([a, h, b]): P3 => [cx + a * s + b * c, cy + a * c - b * s, h]);
};

/** A lane `w` wide to either side of a line: its edge all round (the left side there, the right side back), mitred at the bends. */
export function lane(line: P2[], w: number): P2[] {
    const side = (s: 1 | -1) => line.map((p, i): P2 => {
        const a = line[i - 1] ?? p, b = line[i + 1] ?? p;
        const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0]!, u[1]!), lv = Math.hypot(v[0]!, v[1]!);
        const d = lu && lv ? [u[0]! / lu + v[0]! / lv, u[1]! / lu + v[1]! / lv] : lu ? u : v, ld = Math.hypot(d[0]!, d[1]!) || 1;
        const n: P2 = [-d[1]! / ld, d[0]! / ld], e = lu ? [-u[1]! / lu, u[0]! / lu] : n, k = w / Math.max(0.4, n[0] * e[0]! + n[1] * e[1]!);
        return [p[0] + n[0] * k * s, p[1] + n[1] * k * s];
    });
    return [...side(-1), ...side(1).reverse()];
}
