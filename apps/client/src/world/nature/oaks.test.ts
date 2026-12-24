import { speciesModels } from './species.ts';
import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { outsideDist } from '../../../../../packages/protocol/src/segment.ts';
import { placeTrees } from './placement.ts';

const ROOT = resolve(process.cwd(), '../..');

it('oaks stand among the other trees, in woods and gardens, and no bough of theirs reaches a wall or a balcony', () => {
    let oaks = 0, all = 0;
    const bad: string[] = [];
    for (const id of ['+0_-1', '+0_-4', '+2_-1', '+2_-2', '-6_-3', '+20_+38']) {
        const { t } = loadedTile(ROOT, id)!, placed = placeTrees(t);
        all += placed.length;
        for (const o of placed) if (o.sp === 'oak') { oaks++; if (t.buildings.some((b) => outsideDist(b.footprint, o.x, o.z) < 6 * o.s + (b.levels > 2 ? 1.5 : 0))) bad.push(`${id} ${o.x}, ${o.z}`); }
        expect(placed.length).toBe(t.trees.length);
    }
    expect(bad).toEqual([]);
    expect(oaks / all).toBeGreaterThan(0.01); expect(oaks / all).toBeLessThan(0.12);
});
it('the map\'s own trees stand in avenues: none is an oak', () => {
    const { t } = loadedTile(ROOT, '+0_+0')!;
    placeTrees(t).forEach((o, i) => { if (t.trees[i]![3]?.[0] === 't') expect(o.sp).not.toBe('oak'); });
});
it('one that sheds has half its leaf cards left, of the same corners, and the core of its crown whole', () => {
    const { crown, thin } = speciesModels().oak, n = crown.index!.count, core = 240, left = thin!.index!.count;
    expect(left - core).toBeLessThan((n - core) * 0.51); expect(left - core).toBeGreaterThan((n - core) * 0.49);
    expect(thin!.getAttribute('position')).toBe(crown.getAttribute('position'));
    expect(Array.from(thin!.index!.array).slice(0, core)).toEqual(Array.from(crown.index!.array).slice(0, core));
    expect(speciesModels().linden.thin).toBeUndefined();
});
