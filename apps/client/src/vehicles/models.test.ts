import { describe, expect, it } from 'vitest';
import { MODELS, carLength } from '@elmhood/traffic';
import { besideOf, carModels, modelOf, paintOf } from '../traffic/models.ts';
import { BEHIND, BESIDE, BRAKING, DRIVING, FARE, HOLLOW, NIGHT, TO_LEFT, TO_RIGHT } from './material.ts';
import { busModels } from '../buses/models.ts';

describe('vehicles', () => {
    it('are small enough, far ones much smaller, and as long as the simulation has them', () => {
        const cars = carModels();
        expect(cars.length).toBe(MODELS * 2);
        for (const geo of [...cars.map((m) => m.geo), ...Object.values(busModels()).map((m) => m.body)]) {
            const [, near] = geo.userData.near as number[], [, far] = geo.userData.far as number[];
            expect(near! / 3).toBeLessThan(4400);
            expect(far! / 3).toBeLessThan(400);
            expect([...geo.getAttribute('position').array].every(Number.isFinite)).toBe(true);
            geo.computeBoundingBox();
            expect(geo.boundingBox!.min.y).toBeCloseTo(0, 2);   // on the road
        }
        cars.forEach((m, i) => {
            expect(m.geo.userData.near[1] / 3).toBeLessThan(3350);   // (within 18 m)
            expect(m.geo.userData.mid[1] / 3).toBeLessThan(2400);   // (a car park holds dozens near by)
            expect(m.len).toBe(carLength((i >> 1) * 16));
            expect(m.geo.userData.far[1] / 3).toBeLessThan(220);
            expect(Math.abs(m.geo.boundingBox!.max.z - m.len / 2)).toBeLessThan(0.1);
        });
    });
    it('every car has one shape and one paint for good, of its own length', () => {
        const seen = new Set<number>(), paints = new Set<string>();
        for (let id = 1; id < 400; id++) {
            const kind = (id % MODELS) * 16 + id % 8, m = modelOf(kind, id);
            expect(m >> 1).toBe(id % MODELS);
            expect(modelOf(kind, id)).toBe(m);
            seen.add(m);
            paints.add(paintOf(kind, id).getHexString());
        }
        expect(seen.size).toBe(8);
        expect(paints.size).toBeGreaterThan(9);
    });
    it('about one driver in three has somebody beside them, the same car always', () => {
        let n = 0;
        for (let id = 1; id <= 3000; id++) { const b = besideOf((id % MODELS) * 16, id); expect(besideOf((id % MODELS) * 16, id)).toBe(b); if (b) n++; }
        expect(n / 3000).toBeGreaterThan(0.3);
        expect(n / 3000).toBeLessThan(0.4);
        // (what a vehicle says of itself is one sum: each a power of two of its own)
        const all = [NIGHT, BRAKING, TO_LEFT, TO_RIGHT, DRIVING, HOLLOW, FARE, BESIDE, BEHIND];
        expect(all.reduce((a, b) => a + b, 0)).toBe(2 ** all.length - 1);
    });
});
