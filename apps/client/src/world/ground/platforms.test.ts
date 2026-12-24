// The stones and lines along a platform's edges meet in its corners, and end with it.
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { outsideDist, type XZ } from '@elmhood/protocol';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { SurfaceBuilder, tint } from './builder.ts';
import { buildPlatforms, mitre } from './platforms.ts';

const STRIP = tint('#c9c5b8');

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
it('the ribbed strip is as wide all along its track, over the tiles\' borders too', () => {
    for (const id of ['+0_+0', '+0_-1', '-1_+0', '-1_-1', '+19_+36']) {
        const t = loadedTile(resolve(process.cwd(), '../..'), id)!.t, b = new SurfaceBuilder(), { minX, maxX, minZ, maxZ } = t.bounds;
        buildPlatforms(t, b);
        const sides = t.areas.filter((a) => a.kind === 'platform').flatMap((a) => a.ring.map((p, i) => [p, a.ring[(i + 1) % a.ring.length]!] as const))
            .filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 8 && !(p[0] === q[0] && (p[0] === minX || p[0] === maxX)) && !(p[1] === q[1] && (p[1] === minZ || p[1] === maxZ)));
        // (from the edge's line, which goes on past the tile: how far from being the strip's one side or its other)
        const near = (d: number[]) => Math.min(...d.flatMap((q) => [Math.abs(q - 1), Math.abs(q - 1.35)]));
        let seen = 0;
        for (let i = 0; i < b.pos.length / 3; i++) {
            const col = b.col.slice(i * 3, i * 3 + 3);
            if (Math.abs(col[0]! - STRIP.r) + Math.abs(col[1]! - STRIP.g) + Math.abs(col[2]! - STRIP.b) > 1e-6) continue;
            const x = b.pos[i * 3]!, z = b.pos[i * 3 + 2]!, off = near(sides.map(([p, q]) => Math.abs((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1])));
            seen++;
            expect(off, `${id} ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.01);
        }
        expect(seen, id).toBeGreaterThan(3);
    }
});
