import { describe, expect, it } from 'vitest';
import { atEdge, EDGE_LOOK, mayStep } from './edge.ts';

// ground for x < 100, none beyond (the region's end, or a cell on its way)
const ground = (x: number) => (x < 100 ? 10 : null);
const h = (x: number, _z: number) => ground(x);

describe('the edge of the ground there is', () => {
    it('no step from ground onto none; any step with none underfoot', () => {
        expect(mayStep(10, null)).toBe(false);
        expect(mayStep(10, 12)).toBe(true);
        expect(mayStep(null, null)).toBe(true);
    });
    it('a player walking at it stops short of it, can walk along and away from it', () => {
        expect(atEdge(h, 100 - EDGE_LOOK / 2, 0, 1, 0)).toBe(true);
        expect(atEdge(h, 90, 0, 1, 0)).toBe(false);
        expect(atEdge(h, 99.5, 0, 0, 1)).toBe(false);
        expect(atEdge(h, 99.5, 0, -1, 0)).toBe(false);
        expect(atEdge(h, 99.5, 0, 0, 0)).toBe(false);
    });
});
