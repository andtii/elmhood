// The wood's stones: granite all over, and nothing of a bark beside it in the picture.
import { expect, it } from 'vitest';
import { barkU } from './placement.ts';
import { pebble, stones } from './stones.ts';

it('are of granite alone, low, with moss on top and stone at the foot', () => {
    const g = stones(null), uv = g.getAttribute('uv'), p = g.getAttribute('position'), c = g.getAttribute('color'), [u0, u1] = barkU('granite');
    let mossy = 0, grey = 0;
    for (let i = 0; i < p.count; i++) {
        expect(uv.getX(i)).toBeGreaterThan(u0); expect(uv.getX(i)).toBeLessThan(u1); expect(p.getY(i)).toBeLessThan(0.5);
        const moss = c.getY(i) > 2 * c.getZ(i);
        if (moss) { mossy++; expect(p.getY(i)).toBeGreaterThan(0); } else grey++;
    }
    expect(Math.min(mossy, grey)).toBeGreaterThan(p.count * 0.2);
});
it('have a fern beside them until the winter, in the same mesh and no higher than a knee', () => {
    const bare = stones(null).getAttribute('position').count, [u0, u1] = barkU('granite');
    for (const look of ['green', 'yellow', 'brown'] as const) {
        const g = stones(look), p = g.getAttribute('position'), uv = g.getAttribute('uv');
        expect(p.count).toBeGreaterThan(bare + 200); expect(g.index!.count / 3).toBeLessThan(460);
        for (let i = bare; i < p.count; i++) { expect(p.getY(i)).toBeLessThan(0.62); expect(p.getY(i)).toBeGreaterThan(-0.05); expect(uv.getX(i)).toBeGreaterThan(u0); expect(uv.getX(i)).toBeLessThan(u1); }
    }
});
it('are in the brooks too, dark with wet and without moss, twenty triangles each', () => {
    const g = pebble(), uv = g.getAttribute('uv'), c = g.getAttribute('color'), [u0, u1] = barkU('granite');
    expect(g.index!.count / 3).toBe(20);
    for (let i = 0; i < uv.count; i++) { expect(uv.getX(i)).toBeGreaterThan(u0); expect(uv.getX(i)).toBeLessThan(u1); expect(c.getY(i)).toBeLessThan(1.2 * c.getZ(i)); }
});
