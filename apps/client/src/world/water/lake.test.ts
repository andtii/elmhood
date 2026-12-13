import { describe, expect, it } from 'vitest';
import { BANK, DEEP, FREEBOARD, lakeDepth, SHALLOW, SHELF, shoreDistance, shoreGround } from './lake.ts';

describe('lakes', () => {
    it('the water deepens from the shore, smoothly', () => {
        expect(lakeDepth(0)).toBe(0);
        expect(lakeDepth(SHELF)).toBeCloseTo(SHALLOW, 6);
        expect(lakeDepth(1000)).toBeCloseTo(DEEP, 6);
        for (let d = 0; d < 60; d += 0.5) expect(lakeDepth(d + 0.5)).toBeGreaterThanOrEqual(lakeDepth(d));
    });
    it('the bank eases down to the water, the bottom goes down under it, with no step at the shore', () => {
        const level = 100, land = 104;
        expect(shoreGround(-0.001, land, level)).toBeCloseTo(level, 2);
        expect(shoreGround(0, land, level)).toBeCloseTo(level + FREEBOARD, 6);
        expect(shoreGround(BANK, land, level)).toBe(land);
        expect(shoreGround(-SHELF, land, level)).toBeCloseTo(level - SHALLOW, 6);
        // low land by the water stays as it is (never raised)
        expect(shoreGround(3, 99.5, level)).toBe(99.5);
    });
    it('the distance to the shore, both ways, from a mask', () => {
        // a 10 × 1 strip: land, land, land, water × 7; 10 m a pixel
        const mask = new Uint8Array([0, 0, 0, 1, 1, 1, 1, 1, 1, 1]);
        const d = shoreDistance(mask, 10, 1, 10);
        expect(d[2]).toBeCloseTo(5, 6);     // the land pixel by the water: its middle is 5 m from the shore
        expect(d[0]).toBeCloseTo(25, 6);
        expect(d[3]).toBeCloseTo(-5, 6);
        expect(d[9]).toBeCloseTo(-65, 6);
    });
});
