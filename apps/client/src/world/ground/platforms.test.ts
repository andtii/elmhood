// The stones and lines along a platform's edges meet in its corners, and end with it.
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { outsideDist, type XZ } from '@elmhood/protocol';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { SurfaceBuilder } from './builder.ts';
import { buildPlatforms, mitre } from './platforms.ts';

it('a corner is where both edges\' insides meet, and never far in a point', () => {
    // (x east, z south: this square's area is positive)
    expect(mitre([0, 0], [10, 0], [10, 10], 1, 1, 1)).toEqual([9, 1]);
    expect(mitre([0, 0], [10, 0], [10, 10], 1, 0, 1)).toEqual([10, 1]);
    expect(mitre([0, 0], [10, 0], [20, 0], 1, 1, 1)).toEqual([10, 1]);
    const [x, z] = mitre([0, 0], [10, 0], [0, 0.5], 1, 1, 1);
    expect(Math.hypot(x - 10, z)).toBeLessThan(4.01);
});
it('nothing on top of a platform reaches past its edge', () => {
    for (const id of ['+0_+0', '+0_-1', '-1_-1', '+19_+36']) {
        const t = loadedTile(resolve(process.cwd(), '../..'), id)!.t, rings = t.areas.filter((a) => a.kind === 'platform').map((a) => a.ring as XZ[]), b = new SurfaceBuilder();
        // (without the strip on the town side, which lies outside it)
        buildPlatforms({ ...t, areas: t.areas.map((a) => ({ ...a, land: undefined })) }, b);
        let out = 0;
        for (let i = 0; i < b.pos.length; i += 3) out = Math.max(out, Math.min(...rings.map((r) => outsideDist(r, b.pos[i]!, b.pos[i + 2]!))));
        expect(out, id).toBeLessThan(0.01);
    }
});
