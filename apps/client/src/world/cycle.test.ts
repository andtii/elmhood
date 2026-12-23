// The bicycles: on the ground, as wide and long as a bicycle, and light where many stand in a row.
import { describe, expect, it } from 'vitest';
import { bicycle } from '../townsfolk/company.ts';

describe('a bicycle', () => {
    it('stands on the ground, and is few triangles in a rack', () => {
        for (const [detail, most] of [[false, 330], [true, 1100]] as const) {
            const g = bicycle('#fff', detail), p = g.getAttribute('position');
            g.computeBoundingBox();
            const { min, max } = g.boundingBox!;
            expect(min.y).toBeGreaterThan(-0.03); expect(min.y).toBeLessThan(0.02);
            expect(max.y).toBeGreaterThan(0.9); expect(max.y).toBeLessThan(1.05);
            expect(max.z - min.z).toBeGreaterThan(1.6); expect(max.z - min.z).toBeLessThan(1.75);
            expect(max.x - min.x).toBeLessThan(0.65);
            expect([...p.array].every(Number.isFinite)).toBe(true);
            expect(p.count / 3).toBeLessThan(most);
        }
    });
});
