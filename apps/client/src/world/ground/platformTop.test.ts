// A platform's surface comes from the pipeline's corner tops, not the ground under it: on platform 1
// at Älmhult the commuters' feet stand on the slab, even where the 5 m terrain grid leans towards
// the raised town side.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { platformTopIn } from './platformTop.ts';

const square: GenTile = { areas: [{ id: 'p', kind: 'platform', ring: [[0, 0], [10, 0], [10, 4], [0, 4]], top: [100, 101, 101, 100] }] } as unknown as GenTile;
const tile = (id: string) => JSON.parse(fs.readFileSync(path.resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8')) as GenTile;

describe('platformTopIn', () => {
    it('is as high as the slab is drawn between its corners, and is null off the platform', () => {
        expect(platformTopIn(square, 5, 1)).toBeCloseTo(100.5, 5);
        expect(platformTopIn(square, 0.5, 2)).toBeCloseTo(100.05, 5);
        expect(platformTopIn(square, 12, 2)).toBeNull();
    });

    it("Älmhult platform 1: the commuters' wait spots are on the slab, at rail top + 0.5", () => {
        // the two ends of platform 1's wait line (town/tiles/+0_+0/commuters.ts)
        for (const [id, x, z] of [['+0_+0', 11.5, -18], ['+0_-1', 5.8, 12]] as const) {
            const t = tile(id), y = platformTopIn(t, x, z);
            expect(y).not.toBeNull();
            const p = t.areas.find((a) => a.kind === 'platform' && a.top)!;
            expect(Math.abs(y! - Math.min(...p.top!))).toBeLessThan(0.15);
        }
    });
});
