import { describe, expect, it } from 'vitest';
import { ACCESSORIES, BOTTOMS, DEFAULT_LOOK, HAIR, HATS, JACKET, KNIT, SKIN, STYLES, TOPS, TROUSERS, randomLook, sanitizeLook } from './look.ts';

describe('CharacterLook', () => {
    it('keeps a valid look as it is', () => {
        expect(sanitizeLook(DEFAULT_LOOK)).toEqual(DEFAULT_LOOK);
    });
    it('falls back to the default for anything unknown', () => {
        expect(sanitizeLook(null)).toEqual({ ...DEFAULT_LOOK, accessories: [] });
        const l = sanitizeLook({ skin: '#123456', style: 'mohawk', hair: 7, jacket: '<script>', accessories: ['glasses', 'jetpack', 'glasses'] });
        expect(l.skin).toBe(DEFAULT_LOOK.skin);
        expect(l.style).toBe(DEFAULT_LOOK.style);
        expect(l.hair).toBe(DEFAULT_LOOK.hair);
        expect(l.jacket).toBe(DEFAULT_LOOK.jacket);
        expect(l.accessories).toEqual(['glasses']);
    });
    it('accepts lower-case hex', () => {
        expect(sanitizeLook({ ...DEFAULT_LOOK, skin: '#7a4a32' }).skin).toBe('#7A4A32');
    });
    it('random looks only use the options', () => {
        let seed = 1;
        const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 200; i++) {
            const l = randomLook(r);
            expect(sanitizeLook(l)).toEqual(l);
        }
    });
    it('has the options of the design', () => {
        // styles: beanie and cap moved to hats (Look v1)
        expect([SKIN, STYLES, HAIR, JACKET, TROUSERS, KNIT, ACCESSORIES, TOPS, BOTTOMS, HATS].map((o) => o.length)).toEqual([6, 5, 6, 6, 5, 5, 4, 3, 3, 4]);
    });
});
