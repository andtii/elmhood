import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { gravelPath, strip } from './laidPath.ts';

describe('a path laid by hand', () => {
    it('is as wide as asked, and mitred where it bends', () => {
        const [a, b] = strip([[0, 0], [10, 0], [10, 10]], 2);
        expect(a!.map(([x, z]) => [x, z].map(Math.round))).toEqual([[0, 1], [0, -1], [11, -1], [9, 1]]);
        expect(b![0]).toEqual(a![3]); expect(b![1]).toEqual(a![2]);
    });
    it('lies over the ground as it is drawn, wherever it goes', () => {
        const n = 6, heights = Array.from({ length: n * n }, (_, i) => Math.sin(i * 1.7) * 2);
        const tile = { terrain: [{ step: 5, n, origin: [0, 0], heights }] } as unknown as GenTile, m = new MeshBuilder();
        gravelPath(tile, m, [[2, 3], [14, 11], [21, 22]], 1.6, new Color('#888'));
        expect(m.triangles).toBeGreaterThan(8);
        for (let i = 0; i < m.pos.length; i += 3) {
            const x = m.pos[i]! / 5, z = m.pos[i + 2]! / 5, I = Math.min(n - 2, Math.floor(x)), J = Math.min(n - 2, Math.floor(z)), u = x - I, v = z - J, H = (p: number, q: number) => heights[q * n + p]!;
            const h = u >= v ? H(I, J) + u * (H(I + 1, J) - H(I, J)) + v * (H(I + 1, J + 1) - H(I + 1, J)) : H(I, J) + u * (H(I + 1, J + 1) - H(I, J + 1)) + v * (H(I, J + 1) - H(I, J));
            expect(m.pos[i + 1]! - h).toBeCloseTo(0.03, 4);
        }
        const up = m.geometry().getAttribute('normal');
        for (let i = 0; i < up.count; i++) expect(up.getY(i)).toBeGreaterThan(0);
    });
});
