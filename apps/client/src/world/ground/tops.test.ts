import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { OVER, propTops, surfaceTops, topProps, type Surface } from './tops.ts';
import type { StreetData } from './streetPaint.ts';

// flat terrain at 10 over 0..20; a pavement 0.18 over it on x 0..4, z 0..4 (two triangles)
const grid = { step: 10, n: 3, origin: [0, 0] as [number, number], heights: Array(9).fill(10) };
const pave: Surface = { position: [0, 10.18, 0, 4, 10.18, 0, 4, 10.18, 4, 0, 10.18, 4], index: [0, 2, 1, 0, 3, 2] };
const tile = (props: GenTile['props']) => ({ id: 't', terrain: [grid], props } as unknown as GenTile);

describe('what furniture stands on', () => {
    it('is the pavement where there is one, by its middle; else the terrain; a bridge\'s own height stays', () => {
        const t = tile([
            { id: 'a', kind: 'bench', p: [1, 1], a: 0 },
            { id: 'b', kind: 'lamp', p: [8, 8] },
            { id: 'c', kind: 'lamp', p: [2, 2], y: 14 },
            { id: 'd', kind: 'bench', p: [4.3, 2], a: 0 },     // its end over the kerb, its middle not
        ]);
        const streets = { things: [{ k: 'shelter', p: [3, 3], a: 0 }, { k: 'bollard', p: [9, 9], a: 0 }], signs: [{ p: [0.5, 3.5], a: 0, s: ['stop'] }] } as unknown as StreetData;
        const tops = propTops(t, streets, [pave]);
        expect([...tops.props].map((y) => (Number.isNaN(y) ? null : +y.toFixed(3)))).toEqual([10.18, null, null, null]);
        expect([...tops.things].map((y) => (Number.isNaN(y) ? null : +y.toFixed(3)))).toEqual([10.18, null]);
        expect(tops.signs[0]).toBeCloseTo(10.18, 3);
        topProps(t, tops);
        expect(t.props.map((p) => p.top)).toEqual([tops.props[0], undefined, undefined, undefined]);
    });
    it("of a bus stop's sign is taken where it stands, beside the bench it was mapped in (props/signSpot.ts)", () => {
        // the bench at (5, 2) off the pavement, facing +z; the sign mapped in it stands at its end (3.7, 2), on the pavement
        const t = tile([{ id: 'b', kind: 'bench', p: [5, 2], a: 0 }, { id: 's', kind: 'bus_stop', p: [4.8, 2], a: 0 }]);
        const tops = propTops(t, undefined, [pave]);
        expect(Number.isNaN(tops.props[0]!)).toBe(true);
        expect(tops.props[1]).toBeCloseTo(10.18, 3);
    });
    it('is not a bridge over it: no higher than OVER above the terrain', () => {
        const deck: Surface = { position: [0, 16, 0, 4, 16, 0, 4, 16, 4, 0, 16, 4], index: [0, 2, 1, 0, 3, 2] };
        expect(surfaceTops([1], [1], grid, [deck])[0]).toBe(10);
        expect(OVER).toBeLessThan(6);
    });
});
