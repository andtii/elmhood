// The balconies of blocks of flats: within their own slab, the railing over the floor with a gap under it, few triangles.
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { LocalFrame, MeshBuilder, Wall, balconyLook, blockBalcony } from '@elmhood/town-kit';

/** One on a wall along x, seen from +z, its floor 3 m up. */
const drawn = (id: string, roof?: number) => {
    const m = new MeshBuilder(), w = new Wall(m, new LocalFrame(0, 0, 0, 10), 0, 0, 1, 0, 0, 1, 12);
    blockBalcony(w, 6, 1.5, 3, 1.35, new Color('#a65a44'), balconyLook(id, false), roof);
    const n = m.triangles, g = m.geometry();
    g.computeBoundingBox();
    return { n, box: g.boundingBox! };
};

describe('a balcony of a block of flats', () => {
    it('keeps to its slab, its handrail a metre over the floor', () => {
        for (const id of ['w1', 'w2', 'w3', 'w4', 'w5']) {
            const { n, box } = drawn(id);
            expect(n).toBeLessThan(75);
            expect([box.min.x, box.max.x].map((v) => +v.toFixed(2))).toEqual([4.47, 7.53]);
            expect(box.max.z).toBeLessThan(1.36); expect(box.min.z).toBeGreaterThan(-0.01);
            expect(box.max.y).toBeCloseTo(14.02, 2); expect(box.min.y).toBeCloseTo(12.84, 2);
        }
    });
    it('has its posts go on up to its own roof', () => { expect(drawn('w1', 5.5).box.max.y).toBeCloseTo(15.5, 2); });
    it('is made alike over a whole block, in several ways over a town, and plainly where its colour was seen', () => {
        const all = Array.from({ length: 60 }, (_, i) => `w${1000 + i}`);
        expect(balconyLook('w1', false)).toEqual(balconyLook('w1', false));
        expect(new Set(all.map((id) => balconyLook(id, false).plates)).size).toBe(3);
        expect(new Set(all.map((id) => balconyLook(id, true).plates))).toEqual(new Set(['plates']));
    });
});
