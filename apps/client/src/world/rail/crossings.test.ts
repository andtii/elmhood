import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { crossingMesh, tileCrossings, withCrossings } from './crossings.ts';
import type { RailData } from './railData.ts';

// a track along z at x = 125, its top at 100.2; a road along x across it at z = -125; ground at 100.1 every 5 m
const n = 51;
const tile = (roads?: unknown): GenTile => ({
    id: '+0_+0', bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 },
    terrain: [{ origin: [0, -250], step: 5, n, heights: new Array(n * n).fill(100.1) }],
    ...(roads === undefined ? {} : { roads }),
} as unknown as GenTile);
const data = { nodes: [], edges: [{ id: 'e', pts: [[125, 100.2, -400], [125, 100.2, 150]] }] } as unknown as RailData;
const road = { edge: 'r', kind: 'residential', width: 6, pts: [[0, -125], [250, -125]] };

describe('level crossings in a town tile', () => {
    it('are found where a road crosses the track at its height, and not where the road goes under', () => {
        const [c] = tileCrossings(tile([road]), data);
        expect(c!.x).toBeCloseTo(125); expect(c!.z).toBeCloseTo(-125);
        expect(tileCrossings(tile([{ ...road, h: [95, 95] }]), data)).toEqual([]);
    });

    it('lower the ground under the road to under the rails, and leave the rest', () => {
        const t = withCrossings(tile([road]), data), g = t.terrain[0]!, H = (i: number, j: number) => g.heights[j * n + i]!;
        expect(H(25, 25)).toBeLessThan(100.2 - 0.1);
        expect(H(25, 5)).toBeCloseTo(100.1);
    });

    it('leave a light cell\'s track alone (it has no roads of a tile, and lays its own)', () => {
        expect(tileCrossings(tile(), data)).toEqual([]);
        expect(crossingMesh(tile(), data)).toBeNull();
    });
});
