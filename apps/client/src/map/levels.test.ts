import { describe, expect, it } from 'vitest';
import { levelAt, mppAt, MIDDLE_FROM, RULE_DPR, SHARP_FROM, SHARPEST, WIDE_FROM } from './levels.ts';

describe('the map\'s levels', () => {
    it('no picture is drawn larger than SHARPEST device px a pixel, at any zoom up to the towns\' 1 m chunks', () => {
        for (let s = 0.002; s < 0.375; s *= 1.01) for (const town of [false, true])
            expect(s * RULE_DPR * mppAt(s, town), `${s.toFixed(4)} px/m, ${town ? 'in a town' : 'out there'}`).toBeLessThanOrEqual(SHARPEST);
    });
    it('the levels in order', () => {
        expect(WIDE_FROM).toBeLessThan(MIDDLE_FROM);
        expect(MIDDLE_FROM).toBeLessThan(SHARP_FROM);
        expect([0.01, 0.03, 0.11, 0.2].map(levelAt)).toEqual(['region', 'wide', 'middle', 'sharp']);
    });
});
