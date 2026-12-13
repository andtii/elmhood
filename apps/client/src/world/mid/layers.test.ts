import { describe, expect, it } from 'vitest';
import { blockId, parseBlockId } from './BlockLayer.tsx';
import { FAR, FAR_SUBS, farHidden } from './MidLayer.tsx';

describe('block layers', () => {
    it('name blocks by a letter and their place', () => {
        expect(blockId('f', -2, 3)).toBe('f-2_3');
        expect(parseBlockId('f-2_3')).toEqual({ bx: -2, by: 3 });
        expect(parseBlockId(blockId('m', 0, -1))).toEqual({ bx: 0, by: -1 });
        expect(() => parseBlockId('x')).toThrow();
    });

    it('leave out the 1 km cells of a far block that the mid layer or a tile draws', () => {
        expect(FAR / FAR_SUBS).toBe(1000);
        // far block 0_0 covers mid blocks 0..4 east and 0..4 north; row 0 is the north row (my 4)
        expect(farHidden(0, 0, (mx, my) => mx === 0 && my === 4)).toBe(1);
        expect(farHidden(0, 0, (mx, my) => mx === 4 && my === 0)).toBe(1 << 24);
        expect(farHidden(-1, -1, (mx, my) => mx === -1 && my === -1)).toBe(1 << 4);   // its north-east cell
        expect(farHidden(0, 0, () => true)).toBe(2 ** 25 - 1);
    });
});
