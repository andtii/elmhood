import { describe, expect, it } from 'vitest';
import { HIDE_WORDS, blockId, parseBlockId } from './BlockLayer.tsx';
import { FAR, FAR_SUBS, farHidden } from './MidLayer.tsx';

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
});
