// What is painted on the streets as lines with bends (letters, a bicycle): whole at every bend, and closed where it is a ring.
import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { SurfaceBuilder } from './builder.ts';
import { WORN, stroke } from './streetPaint.ts';

const flat: GenTile['terrain'][0] = { n: 3, step: 10, origin: [-10, -10], heights: new Array(9).fill(0) };
/** Whether the paint covers a point. */
const covers = (pts: XZ[]) => {
    const b = new SurfaceBuilder();
    stroke(b, flat, pts, 0.06, WORN);
    const at = (i: number): XZ => [b.pos[b.idx[i]! * 3]!, b.pos[b.idx[i]! * 3 + 2]!], side = (p: XZ, q: XZ, x: number, z: number) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
    return (x: number, z: number) => Array.from({ length: b.idx.length / 3 }, (_, k) => [at(k * 3), at(k * 3 + 1), at(k * 3 + 2)] as const).some(([p, q, r]) => { const s = [side(p, q, x, z), side(q, r, x, z), side(r, p, x, z)]; return s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9); });
};

describe('a painted line with bends', () => {
    it('has no gap at the outside of a bend', () => {
        const on = covers([[0, 0], [1, 0], [1, 1]]);
        for (const p of [[0.5, 0], [1, 0.5], [1.05, -0.05], [1.03, -0.02], [0.95, 0.04]]) expect(on(p[0]!, p[1]!), `${p}`).toBe(true);
        expect(on(1.1, -0.1)).toBe(false); expect(on(0.5, 0.5)).toBe(false);
    });
    it('is closed where it comes back to its beginning', () => {
        const n = 14, ring = Array.from({ length: n + 1 }, (_, i): XZ => [Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)]), on = covers(ring);
        for (let a = 0; a < 6.28; a += 0.02) { const k = Math.cos(Math.PI / n) / Math.cos((a % ((2 * Math.PI) / n)) - Math.PI / n); expect(on(Math.cos(a) * k, Math.sin(a) * k), a.toFixed(2)).toBe(true); }
        expect(on(1.05 * Math.cos(Math.PI / n), 0)).toBe(true);
    });
});
