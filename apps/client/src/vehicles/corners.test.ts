// Seen from above a car's corners are round: its nose and tail reach farthest in the middle, and what is said of its length holds.
import { describe, expect, it } from 'vitest';
import { carModels } from '../traffic/models.ts';

describe("the cars' corners", () => {
    it('lie back from the middle of the nose and the tail, on both sides alike, the car as long as it says', () => {
        for (const { geo, len, width } of carModels()) {
            const p = geo.getAttribute('position'), index = geo.index!, [from, count] = geo.userData.near as [number, number];
            const ends = (out: number, x0: number, x1: number) => { let far = -Infinity; for (let i = from; i < from + count; i++) { const n = index.getX(i), x = p.getX(n); if (x >= x0 && x <= x1 && p.getY(n) < 1) far = Math.max(far, out * p.getZ(n)); } return far; };
            for (const out of [-1, 1]) {
                const middle = ends(out, -width * 0.3, width * 0.3), right = ends(out, width * 0.37, width), left = ends(out, -width, -width * 0.37);
                expect(middle).toBeCloseTo(len / 2, 1);
                expect(right).toBeLessThan(middle - 0.05);
                expect(left).toBeCloseTo(right, 2);
            }
        }
    });
});
