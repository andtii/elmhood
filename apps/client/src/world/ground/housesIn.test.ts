import { describe, expect, it } from 'vitest';
import type { GenBuilding, GenTile, XZ } from '@elmhood/town-kit';
import { WALL_KERB, housesIn } from './housesIn.ts';
import { carriageway } from './carriageway.ts';

const street = { pts: [[10, 100], [200, 100]] as XZ[], width: 6.5 };
const house = (x0: number, z0: number, x1: number, z1: number, kind = 'house') => ({
    id: 'w1', kind, footprint: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as XZ[], obb: { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, angle: 0, len: x1 - x0, wid: z1 - z0 },
});

describe('a house in the street', () => {
    it('is one whose wall is well inside it, not one beside it, one it goes through, a garage it ends in, or a roof', () => {
        const count = (h: ReturnType<typeof house>, s = street) => housesIn([h], [s]).length;
        expect(count(house(50, 102, 70, 112))).toBe(1);
        expect(count(house(50, 103.1, 70, 112))).toBe(0);
        expect(count(house(50, 95, 70, 105))).toBe(0);
        expect(count(house(198, 95, 210, 105))).toBe(0);
        expect(count(house(50, 102, 70, 112, 'carport'))).toBe(0);
    });
    it('has a kerb before its wall, and the rest of the street is as it was', () => {
        const tile = (buildings: unknown[]) => ({ bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, areas: [], buildings, roads: [{ edge: 'w9:0', kind: 'residential', surface: 'asphalt', ...street }] }) as unknown as GenTile;
        const h = house(50, 102, 70, 112) as unknown as GenBuilding, a = carriageway(tile([h])).fc, b = carriageway(tile([])).fc;
        expect(b.at(60, 102.5)).toBeLessThan(0);
        for (const x of [52, 60, 68]) { expect(a.at(x, 102.2)).toBeGreaterThan(0); expect(a.at(x, 102 - WALL_KERB - 0.6)).toBeLessThan(0); }
        for (const x of [20, 40, 90, 150]) expect(a.at(x, 102.5)).toBeCloseTo(b.at(x, 102.5));
        expect(a.at(60, 98)).toBeCloseTo(b.at(60, 98));
    });
});
