import { describe, expect, it } from 'vitest';
import { mayStand, type ChurchyardPlan } from './churchyardPlan.ts';

describe('a churchyard', () => {
    const p: ChurchyardPlan = { paths: [{ pts: [[0, 0], [20, 0]], w: 2 }], walls: [{ pts: [[0, 30], [20, 30]] }], hedges: [{ pts: [[0, 20], [8, 20]] }], trees: [[15, 15, 12, 4, 'linden']], lamps: [[3, 8]], benches: [[3, 12, 0]] };
    it('has no stone on a path, in a hedge, a wall or a tree, at a lamp or a bench, nor by a house', () => {
        const house = [[[10, 5], [14, 5], [14, 9], [10, 9]]] as const, ok = (x: number, z: number) => mayStand(p, house, x, z);
        for (const [x, z] of [[5, 1.5], [4, 20.6], [9, 29], [15, 14], [3.4, 8.2], [4, 13], [12, 7], [15, 8]]) expect(ok(x!, z!), `${x}, ${z}`).toBe(false);
        for (const [x, z] of [[5, 4], [4, 25], [18, 20], [19, 5]]) expect(ok(x!, z!), `${x}, ${z}`).toBe(true);
    });
});
