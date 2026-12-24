import { describe, expect, it } from 'vitest';
import { carModels } from '../traffic/models.ts';
import { HEAD, TAIL } from './builder.ts';

describe("the cars' lamps", () => {
    it('have what is behind their glass drawn on them near by (the tail lamps with the indicator in them), over the whole lamp, and are plain far off', () => {
        for (const { geo } of carModels()) {
            const surf = geo.getAttribute('aSurf'), part = geo.getAttribute('aPart'), index = geo.index!;
            for (const kind of [HEAD, TAIL]) {
                const seen = (key: 'near' | 'far') => {
                    const [from, count] = geo.userData[key] as [number, number], out: { u: number; v: number; drawn: boolean; far: boolean }[] = [];
                    for (let i = from; i < from + count; i++) { const n = index.getX(i); if (surf.getX(n) === kind) out.push({ u: part.getX(n), v: part.getY(n), drawn: part.getZ(n) === 2, far: Math.abs(part.getZ(n) - 0.4) < 0.01 }); }
                    return out;
                };
                const near = seen('near').filter((q) => q.drawn);
                expect(near.length).toBeGreaterThan(0);
                expect(Math.min(...near.map((q) => q.u))).toBeCloseTo(0);
                expect(Math.max(...near.map((q) => q.u))).toBeGreaterThan(1.1);   // round the corner
                expect(Math.max(...near.map((q) => q.v))).toBeCloseTo(1);
                expect(seen('far').some((q) => q.drawn)).toBe(false);
                // (and those behind blink there too)
                expect(seen('far').every((q) => q.far === (kind === TAIL))).toBe(true);
            }
        }
    });
});
