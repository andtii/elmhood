// The kerb is lowered where a drive comes out on the street, over the drive's width and no more.
import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { STREET } from '@elmhood/protocol';
import { SurfaceBuilder } from './builder.ts';
import { lowAt, lowKerbs } from './driveKerbs.ts';
import { KERB_H, ROAD_LIFT, buildRoads } from './roads.ts';

// a street along x at z = 0, 6 m wide, in a built-up area: a kerb and a pavement on both sides
const street = { edge: 'w1:0', kind: 'residential', width: 6, lanes: 2, pts: [[0, 125], [250, 125]] as XZ[] };
const tile = { id: '+0_-1', tx: 0, ty: -1, bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, terrain: [{ n: 51, step: 5, origin: [0, 0], heights: new Array(51 * 51).fill(100) }],
    areas: [{ kind: 'residential', ring: [[0, 0], [250, 0], [250, 250], [0, 250]] }], roads: [street], rails: [], trees: [], props: [], buildings: [] } as unknown as GenTile;
const drive = { a: [100, 140] as XZ, b: [100, 131] as XZ, w: 3 };
/** The highest of the kerb and the pavement over the flat ground, between two distances from the street's middle. */
const over = (drives: (typeof drive)[], x: number, from: number, to: number) => {
    const s = new SurfaceBuilder();
    buildRoads(tile, s, new SurfaceBuilder(), undefined, [], drives);
    let y = 0;
    for (let i = 0; i < s.pos.length; i += 3) { const d = s.pos[i + 2]! - 125; if (Math.abs(s.pos[i]! - x) < 0.6 && d >= from && d <= to) y = Math.max(y, s.pos[i + 1]! - 100); }
    return y;
};
const KERB: [number, number] = [2.9, 3 + STREET.kerb + 0.01], full = ROAD_LIFT + KERB_H;

describe('the kerb before a drive', () => {
    it('is down over its width, and up again beside it and across the street', () => {
        expect(over([drive], 100, ...KERB)).toBeLessThan(ROAD_LIFT + 0.04);
        expect(over([], 100, ...KERB)).toBeGreaterThan(full - 0.01);
        for (const x of [97, 103]) expect(over([drive], x, ...KERB)).toBeGreaterThan(full - 0.01);
        expect(over([drive], 100, -KERB[1], -KERB[0])).toBeGreaterThan(full - 0.01);
    });
    it('leaves the pavement level where one walks', () => {
        expect(over([drive], 100, 4, 5)).toBeGreaterThan(full - 0.01);
    });
    it('is found from the end of the drive, at a slant too, and only where the drive crosses it', () => {
        const edge = (_: number, z: number) => Math.abs(z - 125) - 3, one = (a: XZ, b: XZ) => lowKerbs([{ a, b, w: 3 }], edge);
        expect(one([100, 140], [100, 131])).toHaveLength(1);
        expect(one([100, 131], [100, 140])).toHaveLength(1);
        const [slant] = one([110, 140], [103, 131]);
        expect(slant!.k[1]).toBeCloseTo(128, 0);
        expect(slant!.half).toBeGreaterThan(1.7);
        expect(lowAt([slant!], ...slant!.k)).toBe(1);
        // along the street, or too far off
        expect(one([80, 129], [100, 129])).toHaveLength(0);
        expect(one([100, 150], [100, 140])).toHaveLength(0);
    });
});
