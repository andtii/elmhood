import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { benchPropId, withBenches } from './tileBenches.ts';

describe("a tile's own benches", () => {
    it('join its props as benches, with ids of their own, once', () => {
        const t = { id: '+45_-69', props: [{ id: 'n1', kind: 'lamp', p: [1, 2] }] } as unknown as GenTile;
        expect(withBenches(t, undefined)).toBe(t);
        expect(withBenches(t, [])).toBe(t);
        const b = withBenches(t, [{ id: 'coop', p: [11218.8, 17066.6], a: -1.53 }]);
        expect(b.props).toEqual([t.props[0], { id: benchPropId('+45_-69', 'coop'), kind: 'bench', p: [11218.8, 17066.6], a: -1.53 }]);
        expect(t.props).toHaveLength(1);                                  // the tile's own data is left as it was
        expect(withBenches(b, [{ id: 'coop', p: [0, 0], a: 0 }]).props).toHaveLength(2);
    });
});
