import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { spawnsFor } from '../../physics/props/spawn.ts';
import { SurfaceBuilder } from './builder.ts';
import { KERB_H, ROAD_LIFT, buildRoads } from './roads.ts';

const ring = Array.from({ length: 24 }, (_, i): XZ => [125 + 9 * Math.cos((Math.PI * i) / 12), 125 + 9 * Math.sin((Math.PI * i) / 12)]);
const tile = (area: object) => ({
    id: '+0_-1', tx: 0, ty: -1, bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, terrain: [{ n: 51, step: 5, origin: [0, 0], heights: new Array(51 * 51).fill(100) }],
    areas: [{ kind: 'parking', ring, ...area }], roads: [], rails: [], trees: [], props: [], buildings: [],
}) as unknown as GenTile;
/** How high over the flat ground the highest of the asphalt and its kerb is. */
const top = (area: object) => {
    const surface = new SurfaceBuilder(), marks = new SurfaceBuilder();
    buildRoads(tile(area), surface, marks);
    return Math.max(...surface.pos.filter((_, i) => i % 3 === 1)) - 100;
};

describe('a turning circle', () => {
    it('is asphalt without a kerb, where a car park has one', () => {
        expect(top({ id: 'lot' })).toBeGreaterThan(KERB_H);
        expect(top({ id: 'lot', kerb: false })).toBeLessThan(ROAD_LIFT + 0.01);
    });
    it('has no cones on it, as some car parks have', () => {
        const cones = (area: object) => spawnsFor(tile(area)).filter((p) => p.kind === 'cone').length;
        const coned = Array.from({ length: 40 }, (_, i) => `lot${i}`).find((id) => cones({ id }))!;
        expect(cones({ id: coned })).toBe(3);
        expect(cones({ id: coned, kerb: false })).toBe(0);
    });
});
