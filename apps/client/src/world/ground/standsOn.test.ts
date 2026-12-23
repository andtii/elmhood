// What stands on a tile shades the ground at its foot: houses all round, hedges and walls but not in their openings.
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import type { Garden } from '../gardens/plan.ts';
import { FOOT_DARK, footShade, standsOn } from './standsOn.ts';

const house = [[10, 10], [20, 10], [20, 18], [10, 18]];
const tile = { bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, buildings: [{ footprint: house }], barriers: [{ kind: 'hedge', h: 1.4, pts: [[0, 40], [30, 40]] }, { kind: 'guard_rail', h: 0.7, pts: [[0, 60], [30, 60]] }] } as unknown as GenTile;
const garden = { fences: [{ kind: 'fence', h: 1, pts: [[0, 50], [9, 50]] }, { kind: 'fence', h: 1, y: 3, pts: [[0, 52], [9, 52]] }], things: [{ kind: 'bush', x: 5, z: 5, s: 1 }, { kind: 'mailbox', x: 7, z: 5, s: 1 }] } as unknown as Garden;

describe('the shade at the foot of what stands', () => {
    it('is that of houses, hedges and what is solid in the gardens, not of rails, posts and what stands on a deck', () => {
        const all = standsOn(tile, [garden]);
        expect(all.map((s) => s.pts[0])).toEqual([[10, 10], [0, 40], [0, 50], [5, 5]]);
        expect(all[0]).toMatchObject({ closed: true });
        expect(all[2]!.k).toBeLessThan(all[1]!.k!);
    });
    it('is not in an opening', () => {
        const hedges = standsOn(tile, [], [], [{ x: 15, z: 40, r: 2 }]).slice(1).map((s) => s.pts.map(([x]) => Math.round(x)));
        expect(hedges).toEqual([[0, 13], [17, 30]]);
    });
    /** How dark it is at (x, z), 0..1. */
    const shade = (stands: Parameters<typeof footShade>[1]) => { const p = footShade(tile.bounds, stands); return (x: number, z: number) => p[(Math.floor(z * 512 / 250) * 512 + Math.floor(x * 512 / 250)) * 4 + 3]! / 255; };
    const wall = { pts: house as [number, number][], closed: true };
    it('is darkest by the wall and gone two metres out', () => {
        const at = shade([wall]), out = [18, 18.5, 19, 19.5, 20.3].map((z) => at(15, z));
        expect(out[0]).toBeGreaterThan(FOOT_DARK * 0.6);
        for (let i = 1; i < out.length; i++) expect(out[i]).toBeLessThan(out[i - 1]!);
        expect(out.at(-1)).toBe(0);
        expect(at(200, 200)).toBe(0);
    });
    it('is as dark between two as by the darker, never more', () => {
        const at = shade([wall, wall, { pts: [[10, 18.5], [20, 18.5]], r: 0.4, k: 0.8 }]);
        for (let z = 17; z < 21; z += 0.25) expect(at(15, z)).toBeLessThanOrEqual(FOOT_DARK);
    });
    it('ends at the tile\'s edge for what stands on it', () => {
        const p = footShade(tile.bounds, [{ pts: [[-1, -1], [251, 251]], r: 0.4 }]);
        expect(p.length).toBe(512 * 512 * 4);
        expect(p[3]).toBeGreaterThan(0);
    });
});
