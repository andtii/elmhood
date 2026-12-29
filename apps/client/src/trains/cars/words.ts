// "green cargo" as it stands on Green Cargo's locos, as bent strokes, and the two colours it goes with: for the Rd2 (gods.ts)
// and the diesel (diesel.ts). Tested in ../freight.test.ts.
import type { CarBuilder, Surface, V3 } from './build.ts';

/** The locos' green, and the dark of the first word. */
export const GREEN = '#2f8f35', INK = '#35363c';

type P2 = [number, number];
/** Each letter's strokes, on a grid where a small letter is 3.8 wide and 5 high; they are drawn 0.95 thick, their corners cut. */
const L = 0.48, R = 3.32, B = 0.48, T = 4.52;
const LETTERS: Record<string, P2[][]> = {
    a: [[[L + 0.2, T], [R, T], [R, 0]], [[R, 2.7], [L, 2.7], [L, B], [R, B]]],
    c: [[[R, 3.4], [R, T], [L, T], [L, B], [R, B], [R, 1.6]]],
    e: [[[R, B], [L, B], [L, T], [R, T], [R, 2.4], [L, 2.4]]],
    g: [[[R, T], [L, T], [L, 0.9], [R, 0.9]], [[R, 5], [R, -1.6], [L, -1.6]]],
    n: [[[L, 0], [L, T], [R, T], [R, 0]]],
    o: [[[1.9, B], [R, B], [R, T], [L, T], [L, B], [1.9, B]]],
    r: [[[0.1, T], [1.5, T], [1.5, 0]], [[0.3, B], [3, B]], [[1.5, T], [R, T], [R, 3.3]]],
};
/** From one letter to the next. */
const PITCH = 4.85;

/** The corners of a stroke cut off, so that it bends as a round one. */
function cut(p: P2[]): P2[] {
    const out: P2[] = [p[0]!];
    for (let i = 1; i + 1 < p.length; i++) {
        const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!];
        for (const q of [a, c]) { const l = Math.hypot(q[0] - b[0], q[1] - b[1]), k = Math.min(0.75, l / 2) / l; out.push([b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]); }
    }
    out.push(p.at(-1)!);
    return out;
}
/** The quads of a word (`round`: its corners cut): [left, left, right, right] of each piece of its strokes, on the letters' grid. */
export function strokes(word: string, round = true): [P2, P2, P2, P2][] {
    const out: [P2, P2, P2, P2][] = [];
    [...word].forEach((ch, n) => {
        for (const s of LETTERS[ch]!) {
            const p = round ? cut(s) : s, side = p.map((_, i): P2 => {
                const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[Math.min(p.length - 1, i + 1)]!;
                const u = (q: P2, r: P2): P2 => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; };
                const d = i === 0 ? u(b, c) : u(a, b), e = i === p.length - 1 ? d : u(b, c), nx = -(d[1] + e[1]), ny = d[0] + e[0], l = Math.hypot(nx, ny), k = 0.475 / ((nx * -d[1] + ny * d[0]) / l);
                return [nx / l * k, ny / l * k];
            });
            for (let i = 0; i + 1 < p.length; i++) {
                const [a, b, f, g] = [p[i]!, p[i + 1]!, side[i]!, side[i + 1]!], x = n * PITCH;
                out.push([[a[0] + f[0] + x, a[1] + f[1]], [a[0] - f[0] + x, a[1] - f[1]], [b[0] - g[0] + x, b[1] - g[1]], [b[0] + g[0] + x, b[1] + g[1]]]);
            }
        }
    });
    return out;
}

/** A word on a surface: `at` gives the point for (u to the right, y up) as one looks at it. */
export function write(b: CarBuilder, word: string, u0: number, y0: number, sx: number, sy: number, s: Surface, out: V3, at: (u: number, y: number) => V3, ys: number[] = [], round = true) {
    for (const q of strokes(word, round)) {
        const p = q.map(([x, y]): P2 => [u0 + x * sx, y0 + y * sy]) as [P2, P2, P2, P2];
        // an upright piece is cut where the side bends
        const t = ys.map((y) => (y - p[0][1]) / (p[3][1] - p[0][1])).filter((k) => Number.isFinite(k) && k > 0.02 && k < 0.98 && Math.abs(p[0][1] - p[1][1]) < 0.01).sort((a, c) => a - c);
        const mix = (a: P2, c: P2, k: number): V3 => at(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k);
        const ks = [0, ...t, 1];
        for (let i = 0; i + 1 < ks.length; i++) b.quad(mix(p[0], p[3], ks[i]!), mix(p[1], p[2], ks[i]!), mix(p[1], p[2], ks[i + 1]!), mix(p[0], p[3], ks[i + 1]!), s, out);
    }
}
