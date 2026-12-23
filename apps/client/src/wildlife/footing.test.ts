import { describe, expect, it } from 'vitest';
import { footing, newFooting } from './footing.ts';

const LONG = 0.6, WIDE = 0.2, MOST = 0.2, out = newFooting();
/** Where each hoof ends up. */
const hooves = (f = out) => [0, 1, 2, 3].map((i) => f.y + (i < 2 ? 1 : -1) * (LONG / 2) * Math.tan(f.pitch) + (i % 2 ? 1 : -1) * (WIDE / 2) * Math.tan(f.roll) + f.up[i as 0]);

describe('an animal on a slope', () => {
    it('stands level on level ground', () => {
        expect(footing([5, 5, 5, 5], LONG, WIDE, MOST, out)).toEqual({ y: 5, pitch: 0, roll: 0, up: [0, 0, 0, 0] });
    });
    it('has every hoof on the ground, uphill, across and on uneven ground', () => {
        for (const h of [[5.1, 5.1, 5, 5], [5, 5.06, 5, 5.06], [5.12, 5.02, 5.05, 4.97]] as const) hooves(footing([...h], LONG, WIDE, MOST, out)).forEach((y, i) => expect(y).toBeCloseTo(h[i]!, 6));
    });
    it('goes nose up uphill, and leans less than the ground does across it', () => {
        expect(footing([5.1, 5.1, 5, 5], LONG, WIDE, MOST, out).pitch).toBeGreaterThan(0);
        footing([5, 5.06, 5, 5.06], LONG, WIDE, MOST, out);
        expect(out.roll).toBeGreaterThan(0);
        expect(out.roll).toBeLessThan(Math.atan2(0.06, WIDE) * 0.6);
    });
    it("a leg gives only so much, whatever is under it", () => {
        for (const u of footing([5, 5, 5, 3], LONG, WIDE, MOST, out).up) expect(Math.abs(u)).toBeLessThanOrEqual(MOST);
    });
});
