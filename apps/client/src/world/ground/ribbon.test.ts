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
    it('wears out into the grass at an end that comes to nothing: narrower and narrower, no wider anywhere, as long as it was', () => {
        const g = { step: 5, n: 9, origin: [0, 0] as [number, number], heights: Array.from({ length: 81 }, () => 100) };
        const draw = (worn?: [boolean, boolean], to = 39) => { const b = new SurfaceBuilder(); ribbon(b, g, [[1, 20], [to, 20]], 2, 0.03, { r: 0.4, g: 0.4, b: 0.4 }, 1, undefined, worn); return b; };
        const wide = (b: SurfaceBuilder, x0: number, x1: number) => { let w = 0; for (let k = 0; k < b.pos.length; k += 3) if (b.pos[k]! >= x0 && b.pos[k]! <= x1) w = Math.max(w, 2 * Math.abs(b.pos[k + 2]! - 20)); return w; };
        const b = draw([false, true]), xs = b.pos.filter((_, k) => k % 3 === 0);
        expect(Math.max(...xs)).toBeCloseTo(39);
        expect(Math.min(...xs)).toBeCloseTo(0); // (its other end is round, as ever)
        expect(wide(b, 2, 33)).toBeCloseTo(2);
        expect(wide(b, 35.9, 36.1)).toBeCloseTo(1.44);
        expect(wide(b, 38.9, 39)).toBeLessThan(0.2);
        expect(b.triangles).toBeLessThanOrEqual(draw().triangles);
        // a short one is not worn away altogether
        expect(wide(draw([false, true], 4), 1, 1.95)).toBeCloseTo(2);
        expect(wide(draw([true, true]), 15, 25)).toBeCloseTo(2);
    });
    it('has no more triangles on an even slope than on the flat', () => {
        expect(over((x) => 100 + x * 0.1).triangles).toBe(over(() => 100).triangles);
    });
});
