import { describe, expect, it } from 'vitest';
import { BUSH, type BushAt } from '../world/nature/bush.ts';
import { asideOf, shrubsBy } from './shrubs.ts';

const bush = (x: number, z: number, wide = 0.6): BushAt => ({ x, y: 0, z, yaw: 0, s: wide / BUSH.wide, v: 0 });
const clear = (list: BushAt[], x: number, z: number, r: number) => list.every((b) => Math.hypot(x - b.x, z - b.z) > b.s * BUSH.wide + r - 0.02);

describe('animals and bushes', () => {
    it('leave an animal in the open where it is', () => {
        const o: [number, number] = [9, 9];
        expect(asideOf(shrubsBy([bush(0, 0)]), 2, 0, 0.3, o)).toBe(false);
        expect(o).toEqual([0, 0]);
    });
    it('put it beside a bush it would stand in, over the edges of the grid too, and out of its very middle', () => {
        const list = [bush(0, 0), bush(-3.9, 8.1), bush(100, -50)], by = shrubsBy(list), o: [number, number] = [0, 0];
        for (const [x, z] of [[0.2, 0.1], [0, 0], [-4.1, 7.9], [100.3, -50.5]] as const) { expect(asideOf(by, x, z, 0.3, o)).toBe(true); expect(clear(list, x + o[0], z + o[1], 0.3)).toBe(true); expect(Math.hypot(...o)).toBeLessThan(1); }
    });
    it('find the way out from between two, and never go farther than told', () => {
        const pair = [bush(0, 0), bush(0.9, 0.3)], o: [number, number] = [0, 0];
        asideOf(shrubsBy(pair), 0.4, 0.3, 0.3, o);
        expect(clear(pair, 0.4 + o[0], 0.3 + o[1], 0.3)).toBe(true);
        const bed = Array.from({ length: 400 }, (_, i) => bush((i % 20) * 0.6, Math.floor(i / 20) * 0.6));
        asideOf(shrubsBy(bed), 5, 5, 0.3, o);
        expect(Math.hypot(...o)).toBeLessThanOrEqual(3.0001);
    });
});
