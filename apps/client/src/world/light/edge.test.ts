import { describe, expect, it } from 'vitest';
import { atEdge, EDGE_LOOK, mayStep, slideAlong } from './edge.ts';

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
    it('a lake is closed like the edge, but whoever is in one may walk out', () => {
        const lake = (x: number, z: number) => x > 50 && x < 60 && z > -10 && z < 10;
        expect(atEdge(h, 49.5, 0, 1, 0, lake)).toBe(true);
        expect(atEdge(h, 49.5, 0, 0, 1, lake)).toBe(false);
        expect(atEdge(h, 55, 0, 1, 0, lake)).toBe(false);
    });

    it('slides along a shore walked at at a slant, and stops only where every way is closed', () => {
        const ground = () => 0;
        const lake = (_x: number, z: number) => z < -5;                     // deep water north of z = -5
        // walking north-east at the shore (z = -4): along it, eastwards
        const [wx, wz] = slideAlong(ground, 0, -4, 1, -1, lake);
        expect(wz).toBeCloseTo(0, 6);
        expect(wx).toBeGreaterThan(0.5);
        // straight at it, at its edge: along it, half as fast
        const [sx, sz] = slideAlong(ground, 0, -4.5, 0, -1, lake);
        expect(Math.abs(sx)).toBeCloseTo(0.5, 6);
        expect(sz).toBeCloseTo(0, 6);
        // in a corner of water on three sides: stopped
        expect(slideAlong(ground, 0, -4.5, 0, -1, (x, z) => z < -5 || Math.abs(x) > 0.5)).toEqual([0, 0]);
    });

    it('in deep water already: out or along, never deeper', () => {
        const ground = (_x: number, z: number) => z;                  // deeper northwards (z falling)
        const lake = (_x: number, z: number) => z < -1;
        const depth = (_x: number, z: number) => Math.max(0, -z);
        expect(atEdge(ground, 0, -3, 0, -1, lake, depth)).toBe(true);    // deeper: stopped
        expect(atEdge(ground, 0, -3, 0, 1, lake, depth)).toBe(false);    // out: free
        expect(atEdge(ground, 0, -3, 1, 0, lake, depth)).toBe(false);    // along: free
        expect(atEdge(ground, 0, -3, 0, -1, lake)).toBe(false);          // (without depths, as before)
    });
});
