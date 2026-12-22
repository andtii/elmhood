import { describe, expect, it } from 'vitest';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder } from './builder.ts';
import { ribbon } from './roads.ts';

/** Ground of 5 m squares, `y` by x: a path along x over it, and how high it is drawn over the ground at its middle. */
function over(y: (x: number) => number) {
    const g = { step: 5, n: 9, origin: [0, 0] as [number, number], heights: Array.from({ length: 81 }, (_, k) => y((k % 9) * 5)) };
    const b = new SurfaceBuilder();
    ribbon(b, g, [[1, 12.3], [39, 12.9]], 1.5, 0.03, [0, 0, 0] as never, 0);
    const v = b.pos, out: number[] = [];
    for (let k = 0; k < b.idx.length; k += 3) {
        const c = [0, 1, 2].map((d) => (v[b.idx[k]! * 3 + d]! + v[b.idx[k + 1]! * 3 + d]! + v[b.idx[k + 2]! * 3 + d]!) / 3);
        out.push(c[1]! - sampleGrid(g, c[0]!, c[2]!));
    }
    return { most: Math.max(...out), least: Math.min(...out), triangles: out.length };
}

describe('a path drawn on the ground', () => {
    it('follows it into the foot of a bank and over its top', () => {
        const flat = over(() => 100), bank = over((x) => (x <= 15 ? 100 : x >= 25 ? 109 : 100 + (x - 15) * 0.9));
        expect(flat.most).toBeCloseTo(0.03);
        expect(bank.most).toBeLessThan(0.14);
        expect(bank.least).toBeGreaterThan(0);
    });
    it('has no more triangles on an even slope than on the flat', () => {
        expect(over((x) => 100 + x * 0.1).triangles).toBe(over(() => 100).triangles);
    });
});
