import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACCESSORIES, BOTTOMS, DEFAULT_LOOK, HAIR, HATS, JACKET, KNIT, SKIN, STYLES, TOPS, TROUSERS, draftLook, randomLook, sanitizeLook, saveDraft, saveLook } from './look.ts';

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

describe('the first figure, when the page starts over in the middle of it', () => {
    afterEach(() => { localStorage.clear(); vi.resetModules(); });
    const opens = async () => { vi.resetModules(); return (await import('./creatorState.ts')).creator.first; };
    it('goes on from what was chosen, though joining has saved the profile\'s figure meanwhile', async () => {
        const mine = { ...DEFAULT_LOOK, hair: HAIR[3]!.value };
        saveDraft(mine);
        saveLook(DEFAULT_LOOK);
        expect(draftLook()).toEqual(mine);
        expect(await opens()).toBe(true);
        saveDraft(null);
        expect(draftLook()).toBeNull();
        expect(await opens()).toBe(false);
    });
});
