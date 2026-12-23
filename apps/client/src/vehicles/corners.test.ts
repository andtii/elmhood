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

    it('stand on wheels one doesn\'t see through from across, under the car', () => {
        for (const { geo, width } of carModels()) for (const key of ['near', 'mid'] as const) {
            const p = geo.getAttribute('position'), index = geo.index!, [from, count] = geo.userData[key] as [number, number], under = 0.1;
            let shut = 0;
            // faces turned to the car's middle, over a hand's breadth from the ground, at each side
            for (let i = from; i < from + count; i += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)) as [number, number, number], x = p.getX(a);
                if (Math.abs(x - p.getX(b)) > 1e-3 || Math.abs(x - p.getX(c)) > 1e-3 || Math.abs(x) > width / 2 || Math.min(p.getY(a), p.getY(b), p.getY(c)) > under) continue;
                const nx = (p.getY(b) - p.getY(a)) * (p.getZ(c) - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (p.getY(c) - p.getY(a));
                if (nx * x < 0) shut++;
            }
            expect(shut, key).toBeGreaterThanOrEqual(4);
        }
    });
});
