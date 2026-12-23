import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { outsideDist } from '../../../../../packages/protocol/src/segment.ts';
import { placeTrees, SIZE } from './placement.ts';

const ROOT = resolve(process.cwd(), '../..');

it('oaks stand among the other trees, in woods and gardens, and none has its crown in a house', () => {
    let oaks = 0, all = 0;
    const bad: string[] = [];
    for (const id of ['+0_-1', '+0_-4', '+2_-1', '+2_-2', '-6_-3', '+20_+38']) {
        const { t } = loadedTile(ROOT, id)!, placed = placeTrees(t);
        all += placed.length;
        for (const o of placed) if (o.sp === 'oak') { oaks++; if (t.buildings.some((b) => outsideDist(b.footprint, o.x, o.z) < SIZE.oak.crown * o.s * 0.9)) bad.push(`${id} ${o.x}, ${o.z}`); }
        expect(placed.length).toBe(t.trees.length);
    }
    expect(bad).toEqual([]);
    expect(oaks / all).toBeGreaterThan(0.01); expect(oaks / all).toBeLessThan(0.12);
});
it('the map\'s own trees stand in avenues: none is an oak', () => {
    const { t } = loadedTile(ROOT, '+0_+0')!;
    placeTrees(t).forEach((o, i) => { if (t.trees[i]![3]?.[0] === 't') expect(o.sp).not.toBe('oak'); });
});
