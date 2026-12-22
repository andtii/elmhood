// A car park over a tile's edge is the same shape on both sides of it.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { inRing, tileBounds, type XZ } from '@elmhood/protocol';
import { onward } from './onward.ts';

const box = { minX: 0, maxX: 250, minZ: 0, maxZ: 250 };

it('goes on past the edge the way its sides came', () => {
    // a slanting strip, 45 degrees, cut at x = 250
    const out = onward([[230, 10], [250, 30], [250, 50], [230, 30]], box);
    expect(out).toEqual([[230, 10], [250, 30], [255, 35], [255, 55], [250, 50], [230, 30]].map((p) => p.map((v) => expect.closeTo(v, 6))));
    // straight across: straight on
    expect(onward([[240, 10], [250, 10], [250, 20], [240, 20]], box)).toEqual([[240, 10], [250, 10], [255, 10], [255, 20], [250, 20], [240, 20]]);
});

it('ends where its sides meet, and goes round a corner of the tile', () => {
    const tip = onward([[240, 10], [250, 14], [250, 16], [240, 20]], box);
    expect(tip.filter((p) => p[0] > 250.01)).toEqual([[252.5, 15], [252.5, 15]].map((p) => p.map((v) => expect.closeTo(v, 6))));
    const corner = onward([[240, 240], [250, 240], [250, 250], [240, 250]], box);
    for (const p of [[253, 253], [253, 245], [245, 253], [245, 245]] as XZ[]) expect(inRing(corner, ...p)).toBe(true);
    expect(onward([[10, 10], [20, 10], [20, 20]], box)).toEqual([[10, 10], [20, 10], [20, 20]]);
});

it('the car parks cut at a real tile edge are the same on both sides of it', () => {
    for (const [id, tiles] of [['w260589597', ['+5_+0', '+6_+0']], ['w1409340143', ['+1_+1', '+1_+2']]] as const) {
        const [a, b] = tiles.map((t) => {
            const g = JSON.parse(readFileSync(`../../town/tiles/${t}/tile.gen.json`, 'utf8')) as GenTile, [tx, ty] = t.split('_').map(Number) as [number, number];
            const bounds = g.bounds ?? tileBounds(tx, ty);
            return { bounds, whole: g.areas.find((x) => x.id === id)!.ring as XZ[] };
        });
        let looked = 0;
        for (const [here, there] of [[a!, b!], [b!, a!]]) {
            const o = onward(here.whole, here.bounds), B = there.bounds;
            // up to 1 m into the next tile (there the outline may turn, which this one can't know) this one's says what the next one's own does
            for (let u = 0.25; u < 250; u += 0.5) for (const d of [0.25, 0.5, 1]) {
                const p: XZ = here.bounds.maxX === B.minX ? [B.minX + d, B.minZ + u] : here.bounds.minX === B.maxX ? [B.maxX - d, B.minZ + u]
                    : here.bounds.maxZ === B.minZ ? [B.minX + u, B.minZ + d] : [B.minX + u, B.maxZ - d];
                expect(inRing(o, ...p), `${id} at ${p}`).toBe(inRing(there.whole, ...p));
                looked++;
            }
        }
        expect(looked).toBeGreaterThan(1000);
    }
});
