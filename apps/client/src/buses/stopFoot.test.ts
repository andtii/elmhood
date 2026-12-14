import { afterEach, describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { footOf } from './stopFoot.ts';
import { registerTerrain, unregisterTerrain } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { topProps } from '../world/ground/tops.ts';

// tile +0_+0, its terrain flat at 10; the map's bus stop sign at (5, -5) on a pavement 0.18 over it
const tile = () => ({ id: '+0_+0', terrain: [{ step: 125, n: 3, origin: [0, -250], heights: Array(9).fill(10) }],
    props: [{ id: 'n1', kind: 'bus_stop', p: [5, -5], a: 0 }] } as unknown as GenTile);
afterEach(() => { tileData.delete('+0_+0'); unregisterTerrain('+0_+0'); });

describe("a stop's name plate", () => {
    it("hangs on the map's sign as it stands on the pavement, once its tile is made", () => {
        const t = tile();
        registerTerrain(t); tileData.set(t.id, t);
        expect(footOf({ x: 5, z: -5, own: false })).toEqual({ y: 10, sure: false });   // not made yet: ask again
        topProps(t, { props: Float32Array.of(10.18), things: new Float32Array(0), signs: new Float32Array(0) });
        const f = footOf({ x: 5, z: -5, own: false })!;
        expect(f.y).toBeCloseTo(10.18, 5);
        expect(f.sure).toBe(true);
    });
    it('of a pole of our own stands on the terrain until the physics has the ground there, and is asked again', () => {
        const t = tile();
        registerTerrain(t); tileData.set(t.id, t);
        expect(footOf({ x: 50, z: -50, own: true })).toEqual({ y: 10, sure: false });
        expect(footOf({ x: 5000, z: -5000, own: true })).toBeNull();
    });
});
