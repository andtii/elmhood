// Animals step out of the way of cars coming at them, the same way on every client.
import { describe, expect, it } from 'vitest';
import { keepClear, CAR_NEAR, CAR_CLEAR, type Passing, type XZ } from './herds.ts';

/** A car at (0, z) going north (−z). */
const north = (z: number): Passing => ({ x: 0, z, hx: 0, hz: -1, len: 4.6 });

describe('animals and cars', () => {
    it('an animal in a car\'s path steps aside, to the side it was already on', () => {
        const out: XZ = [0, 0];
        keepClear(0.5, -8, [north(0)], 1, out); // 8 m ahead, half a metre right of its line
        expect(out[0]).toBeCloseTo(CAR_CLEAR, 9);
        expect(out[1]).toBe(-8);
        keepClear(-1, -9, [north(0)], 1, out);
        expect(out[0]).toBeCloseTo(-CAR_CLEAR, 9);
    });

    it('cars far ahead, passed long ago or well to the side change nothing', () => {
        const out: XZ = [0, 0];
        for (const [x, z] of [[0.5, -(CAR_NEAR + 1)], [0.5, 30], [CAR_CLEAR + 0.1, -10]]) {
            keepClear(x, z, [north(0)], 1, out);
            expect(out).toEqual([x, z]);
        }
        keepClear(0.5, -20, [north(0)], 0, out); // no cars
        expect(out).toEqual([0.5, -20]);
    });

    it('moves smoothly as a car drives past, and comes back afterwards', () => {
        const out: XZ = [0, 0];
        let last = 0.5, worst = 0;
        for (let z = 40; z >= -70; z -= 0.1) { // the car from 40 m before the animal to 30 m past it
            keepClear(0.5, -20, [north(z - 20)], 1, out);
            worst = Math.max(worst, Math.abs(out[0] - last));
            last = out[0];
        }
        expect(worst).toBeLessThan(0.025); // at most a quarter of the car's speed, sideways
        expect(last).toBe(0.5);
    });

    it('is a pure function of the cars: every client puts the animal at the same place', () => {
        const cars = [north(0), { x: 5, z: -30, hx: -1, hz: 0, len: 5.3 }];
        const a: XZ = [0, 0], b: XZ = [0, 0];
        keepClear(1, -22, cars, 2, a);
        keepClear(1, -22, cars.map((c) => ({ ...c })), 2, b);
        expect(a).toEqual(b);
    });
});
