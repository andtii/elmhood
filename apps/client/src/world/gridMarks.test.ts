import { describe, expect, it } from 'vitest';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { fillRing, type Grid } from './gridMarks.ts';
import { rng } from './nature/rand.ts';

describe('fillRing', () => {
    const g: Grid = { n: 30, step: 1, x0: 0.5, z0: 0.5 }, r = rng(3);
    const same = (corners: number, wide: number) => {
        const x = r() * 34 - 2, z = r() * 34 - 2, ring = Array.from({ length: corners }, () => [x + r() * wide, z + r() * wide] as [number, number]), mask = new Uint8Array(g.n * g.n);
        fillRing(g, mask, ring);
        for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) expect(mask[j * g.n + i], `${ring} at ${i}, ${j}`).toBe(inRing(ring, g.x0 + i, g.z0 + j) ? 1 : 0);
        return mask.some(Boolean);
    };
    it('marks the points inside: rings that cross themselves, over the edges, and triangles too small to hold one', () => {
        for (let n = 0; n < 60; n++) same(7, 20);
        const held = Array.from({ length: 200 }, () => same(3, 1.5)).filter(Boolean).length;
        expect(held).toBeGreaterThan(20);
        expect(held).toBeLessThan(180);
    });
});
