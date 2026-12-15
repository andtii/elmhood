import { describe, expect, it } from 'vitest';
import { HIDE_WORDS, blockId, parseBlockId } from './BlockLayer.tsx';
import { FAR, FAR_SUBS, farHidden, farWalls } from './MidLayer.tsx';
import { WALL } from './mesh.ts';
import { cellShown } from '../border.ts';

describe('block layers', () => {
    it('name blocks by a letter and their place', () => {
        expect(blockId('f', -2, 3)).toBe('f-2_3');
        expect(parseBlockId('f-2_3')).toEqual({ bx: -2, by: 3 });
        expect(parseBlockId(blockId('m', 0, -1))).toEqual({ bx: 0, by: -1 });
        expect(() => parseBlockId('x')).toThrow();
    });

    it('leave out the tiles of a far block that a mid block or a full tile draws', () => {
        expect(FAR / FAR_SUBS).toBe(250);
        const mask = (bx: number, by: number, near: (tx: number, ty: number) => boolean) => {
            const out = new Int32Array(HIDE_WORDS);
            farHidden(bx, by, near, out);
            const bits: number[] = [];
            for (let k = 0; k < 32 * HIDE_WORDS; k++) if ((out[k >> 5]! >> (k & 31)) & 1) bits.push(k);
            return bits;
        };
        // far block 0_0 covers tiles 0..19 east and 0..19 north; row 0 is the north row (ty 19)
        expect(mask(0, 0, (tx, ty) => tx === 0 && ty === 19)).toEqual([0]);
        expect(mask(0, 0, (tx, ty) => tx === 19 && ty === 0)).toEqual([399]);
        expect(mask(-1, -1, (tx, ty) => tx === -1 && ty === -1)).toEqual([19]);   // its north-east tile
        expect(mask(0, 0, () => true)).toHaveLength(400);
    });

    it('hang a wall from the far ground only where the light ground ends for good', () => {
        // light ground east of x = 1000: the cells just west of it get a wall on their east side, all the way
        const w = farWalls(0, 0, (x) => x > 1000)!;
        expect([...w].filter((v) => v).length).toBe(FAR_SUBS);
        for (let row = 0; row < FAR_SUBS; row++) expect(w[row * FAR_SUBS + 3]).toBe(WALL.e);
        // ... also when it begins in the next block; none where there is light ground everywhere or nowhere
        expect(farWalls(0, 0, (x) => x > 5000)![19]).toBe(WALL.e);
        expect(farWalls(0, 0, () => true)).toBeNull();
        expect(farWalls(0, 0, () => false)).toBeNull();
    });

    it('find the kommun\'s border across Möckeln', () => {
        const t = performance.now(), w = farWalls(0, 3, cellShown)!;
        expect(performance.now() - t).toBeLessThan(200);
        // the sub-cell west of x = 3750 at z -15500..-15250: row 18 from the north, column 14
        expect(w[18 * FAR_SUBS + 14]! & WALL.e).toBe(WALL.e);
    });
});
