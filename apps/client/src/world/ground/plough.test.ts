import { describe, expect, it } from 'vitest';
import { KERB, LANE, OPEN, ploughed, SLUSH, TRACK } from './plough.ts';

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
