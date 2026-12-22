import { expect, it } from 'vitest';
import { lowestRound } from '@elmhood/town-kit';

it('the walls begin below the lowest ground round the house, also in a dip between two corners', () => {
    const ring: [number, number][] = [[0, 0], [20, 0], [20, 8], [0, 8]];
    expect(lowestRound(ring, () => -0.2)).toBeCloseTo(-0.2);
    expect(lowestRound(ring, (u, v) => (v === 0 && u > 8 && u < 12 ? -1.1 : 0))).toBeCloseTo(-1.1);
    expect(lowestRound(ring, (u, v) => (u === 0 && v > 3 && v < 5 ? -0.7 : 0))).toBeCloseTo(-0.7); // (the side back to the first corner)
});
