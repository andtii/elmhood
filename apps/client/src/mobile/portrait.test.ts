import { describe, expect, it } from 'vitest';
import { BASE_FOV, SIDE_MIN, TALL_MAX, portraitFov, townFov } from './portrait.ts';

const side = (fov: number, aspect: number) => (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) * 180) / Math.PI;

describe('portraitFov', () => {
    it('keeps the desktop angle on wide and square screens', () => {
        for (const a of [16 / 9, 4 / 3, 1]) expect(portraitFov(a)).toBe(BASE_FOV);
    });
    it('widens an upright phone to see SIDE_MIN across', () => {
        const a = 390 / 664, f = portraitFov(a);
        expect(f).toBeGreaterThan(BASE_FOV);
        expect(f).toBeLessThanOrEqual(TALL_MAX);
        expect(side(f, a)).toBeGreaterThan(SIDE_MIN - 0.5);
    });
    it('an upright iPad needs less', () => {
        expect(portraitFov(768 / 1024)).toBeLessThan(portraitFov(390 / 664));
    });
    it('stops at TALL_MAX on a very tall screen', () => {
        expect(portraitFov(0.3)).toBe(TALL_MAX);
    });
    it('ignores a screen with no size yet', () => {
        expect(portraitFov(0)).toBe(BASE_FOV);
        expect(portraitFov(NaN)).toBe(BASE_FOV);
    });
});

it('adds the riding lens once to the current orientation and returns to the base at rest', () => {
    for (const aspect of [390 / 844, 768 / 1024, 844 / 390]) {
        expect(townFov(aspect, true, 5)).toBe(portraitFov(aspect) + 5);
        expect(townFov(aspect, true, 0)).toBe(portraitFov(aspect));
        expect(townFov(aspect, false, 5)).toBe(BASE_FOV + 5);
    }
});
