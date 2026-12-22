import { describe, expect, it } from 'vitest';
import { CLEARED, GRAVEL, KERB, LANE, OPEN, isCleared, lying, ploughed, SLUSH, TRACK } from './plough.ts';

describe('what is cleared or driven', () => {
    it('says itself how much may lie, past any distance to an edge', () => {
        // (99: a surface with no edge; the shader takes what is over 99.5)
        for (const s of [0, CLEARED, ...Object.values(GRAVEL), 1]) { expect(lying(s)).toBeGreaterThan(99.5); expect(lying(s)).toBeLessThanOrEqual(101); }
        expect(CLEARED).toBeLessThan(OPEN);
        expect(GRAVEL.track).toBeLessThan(GRAVEL.between);
    });
    it('most paths and drives are, the same told over a tile\'s edge', () => {
        const all = Array.from({ length: 1200 }, (_, i) => (i + 0.5) / 1200), coarse = (v: number) => Math.round(((Math.floor(v * 12) + 0.5) / 12) * 100) / 100;
        expect(all.filter((v) => !isCleared(v)).length).toBe(100);
        for (const v of all) expect(isCleared(coarse(v))).toBe(isCleared(v));
    });
});

describe('ploughed streets in snow', () => {
    it('keep snow along the kerb, the wheels\' tracks clear, slush between them', () => {
        expect(ploughed(0)).toBeCloseTo(KERB, 2);
        expect(ploughed(0.9)).toBeCloseTo(TRACK, 2);            // the near wheel
        expect(ploughed(2.4)).toBeCloseTo(TRACK, 2);            // the far wheel
        expect(ploughed(1.65)).toBeCloseTo(SLUSH, 2);           // between them
    });
    it('the same lane by lane, with a thin ridge where two lanes meet', () => {
        expect(ploughed(LANE + 0.9)).toBeCloseTo(TRACK, 2);
        expect(ploughed(LANE)).toBeCloseTo(KERB, 2);            // the ridge between the lanes
        expect(ploughed(LANE - 0.6)).toBeLessThan(0.3);         // not a wide one
    });
    it('a square or a car park: driven over everywhere, as before', () => {
        expect(ploughed(99)).toBeCloseTo(OPEN, 3);
        for (let d = 0; d <= 12; d += 0.05) { const v = ploughed(d); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    });
});
