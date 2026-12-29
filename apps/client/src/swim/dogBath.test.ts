// The dogs' bathing place: its path ends by the water, runs clear of the trees, and each sign points on along the way.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { lineDist } from '@elmhood/protocol';
import { windowOf } from '../world/water/farFiles.ts';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { pointing } from '../world/arrowSign.ts';
import { DOG_BATH, dogBathLand } from './dogBath.ts';

const tile = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+2_+10/tile.gen.json'), 'utf8')) as { trees: [number, number][] };

it('the path goes from the track to the water\'s edge, between the trees', async () => {
    const [x, z] = DOG_BATH.path.at(-1)!, c = cellCorner(2, 10), lakes = lakesOf(null, null, c.x, c.z, await windowOf(2, 10)), l = lakes.at(x, z);
    expect(l && Math.abs(l.d)).toBeLessThan(3);
    const land = dogBathLand();
    expect(lakes.at(land.x, land.z)?.d ?? 9).toBeGreaterThan(0);
    for (const [tx, tz] of tile.trees) {
        expect(lineDist(DOG_BATH.path as [number, number][], tx, tz)).toBeGreaterThan(1.1);
        for (const [px, pz] of [...DOG_BATH.signs.map((s) => s.at), DOG_BATH.bin.at]) expect(Math.hypot(px - tx, pz - tz)).toBeGreaterThan(1);
    }
});

it('a sign points where it says', () => {
    for (const { at, to } of DOG_BATH.signs) { const r = pointing(at, to), d = Math.hypot(to[0] - at[0], to[1] - at[1]); expect(at[0] + Math.cos(r) * d).toBeCloseTo(to[0]); expect(at[1] - Math.sin(r) * d).toBeCloseTo(to[1]); }
});
