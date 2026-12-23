// Field, meadow and lawn (town-kit's open-ground.ts): lawn by the houses, fields beyond, the same in every tile and from afar.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { GROUND, OPEN_KINDS, OPEN_STEP, grassAt, meanOpen, openColour, openPicture, openShare, openSide } from '@elmhood/town-kit';
import { edgeWays } from '../../../../tools/scripts/edgeWays.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { withHomes } from './gardens/overEdges.ts';

const ROOT = resolve(process.cwd(), '../..');
const pixel = (p: Uint8ClampedArray, side: number, i: number, j: number) => [...p.subarray((j * side + i) * 4, (j * side + i) * 4 + 4)];

describe('open ground', () => {
    it('is lawn by a house and field out in the open, and goes over evenly', () => {
        const homes = [0, 0, 6], hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
        expect(grassAt('grass', 15, 0, homes)).toEqual(hex(GROUND.grass!));
        expect(grassAt('grass', 90, 0, homes)).toEqual(openColour('grass', 90, 0));
        let last = 0;
        for (let x = 20; x < 60; x++) { const k = openShare(x, 0, homes); expect(k).toBeGreaterThanOrEqual(last); expect(k - last).toBeLessThan(0.1); last = k; }
        expect(last).toBe(1);
    });
    it('is green enough for the ground\'s grass everywhere, and no two kinds have the same middle colour', () => {
        for (const kind of OPEN_KINDS) for (let i = 0; i < 4000; i++) {
            const c = openColour(kind, (i % 80) * 13.7 - 9000, Math.floor(i / 80) * 21.3 - 4000), most = Math.max(...c);
            // (the shader tells grass from hard ground by this: ground/materials.ts TERRAIN_FRAG)
            expect((most - Math.min(...c)) / most).toBeGreaterThan(0.42);
        }
        const [base, , farm] = OPEN_KINDS.map(meanOpen);
        expect(farm![0] - base![0]).toBeGreaterThan(5);
    });
    it('meets over the edge of two tiles: the same colours, and as much of them', () => {
        // two tiles in Göteryd, one beside the other, with houses near the edge
        const ids = ['-62_+9', '-61_+9'], ways = edgeWays(ROOT, [...ids, '-62_+10', '-61_+10', '-62_+8', '-61_+8', '-63_+9', '-60_+9']);
        const [w, e] = ids.map((id) => withHomes(loadedTile(ROOT, id)!.t, ways[id]));
        const side = openSide(250), a = openPicture('base', w!.bounds.minX, w!.bounds.minZ, 250, w!.homes!)!, b = openPicture('base', e!.bounds.minX, e!.bounds.minZ, 250, e!.homes!)!;
        let seen = 0;
        for (let j = 0; j < side; j++) for (const [i, k] of [[side - 2, 0], [side - 1, 1]] as const) {
            const p = pixel(a, side, i, j), q = pixel(b, side, k, j);
            expect(p).toEqual(q);
            if (p[3]) seen++;
        }
        expect(seen).toBeGreaterThan(side / 2);
        expect(OPEN_STEP * (side - 2)).toBe(250);
    });
});
