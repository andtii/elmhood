// Each kind of tree has its own bark, and none runs into its neighbour in the picture they share.
import { expect, it } from 'vitest';
import { bareModel } from './bare.ts';
import { BARK_COLUMNS, BARK_RIM, SPECIES, barkU, type Bark, type Species } from './placement.ts';
import { speciesModels } from './species.ts';

const BARK: Record<Species, Bark> = { linden: 'ridges', maple: 'ridges', birch: 'birch', spruce: 'scales', pine: 'plates', oak: 'plates' };

it('the barks lie apart, a rim at each side of them', () => {
    const all = (['plates', 'birch', 'ridges', 'scales', 'granite'] as const).map(barkU);
    expect(all[0]![0]).toBeGreaterThan(0); expect(all.at(-1)![1]).toBeLessThan(1);
    for (let k = 1; k < all.length; k++) expect(all[k]![0] - all[k - 1]![1]).toBeCloseTo(2 * BARK_RIM / BARK_COLUMNS);
});
it('a tree has its own from its foot to its boughs, near and coarse, in leaf and bare', () => {
    for (const sp of SPECIES) {
        const [from, to] = barkU(BARK[sp]), m = speciesModels()[sp], bare = bareModel(sp);
        for (const g of [m.trunk, m.midTrunk, ...(bare ? [bare.wood, bare.midWood] : [])]) {
            const uv = g.getAttribute('uv'), u = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
            expect(Math.min(...u), sp).toBeCloseTo(from); expect(Math.max(...u), sp).toBeCloseTo(to);
        }
    }
});
