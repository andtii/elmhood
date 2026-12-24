import { expect, it } from 'vitest';
import { Fish } from './shoal.ts';

for (const pike of [false, true]) {
    it((pike ? 'pike' : 'perch') + ' turns away from a diver and returns without crossing the bank', () => {
        const fish = new Fish(pike, 0), floor = (x: number) => x < 2.6 ? -2 : 0;
        fish.place(0, -1, 0);
        for (let k = 0; k < 60; k++) fish.step(k / 60, 1 / 60, -0.5, -1, 0, 0, floor);
        expect(fish.x).toBeGreaterThan(0.9);
        for (let k = 0; k < 200; k++) fish.step(1 + k / 60, 1 / 60, -0.5, -1, 0, 0, floor);
        expect(fish.x).toBeLessThan(2.6);
        for (let k = 0; k < 720; k++) fish.step(5 + k / 60, 1 / 60, 20, -1, 20, 0, floor);
        expect(Math.hypot(fish.x, fish.z)).toBeLessThan(1.6);
        expect(fish.y).toBeLessThan(-0.3);
        expect(fish.y).toBeGreaterThan(-1.75);
    });
}
