import { describe, expect, it } from 'vitest';
import { onTrack, TRACK } from './depot.ts';
import { Ruts } from './ruts.ts';

describe('the wheels\' marks', () => {
    const roll = (r: Ruts, yaw: number, fa: number, fb: number) => { for (let s = -3; s <= 3; s += 0.1) { const p = onTrack(4 + fa * s, -2 + fb * s); r.press(p.x, p.z, yaw, s); } };
    const deep = (r: Ruts, a: number, b: number) => { const p = onTrack(a, b); return r.at(p.x, p.z); };
    it('lie where the wheel rolled, as wide as the tyre, along the track and across it', () => {
        const r = new Ruts();
        roll(r, TRACK.yaw, 1, 0);
        expect(deep(r, 4, -2)).toBeGreaterThan(0.4); expect(deep(r, 6.5, -2)).toBeGreaterThan(0.4);
        expect(deep(r, 4, -1.4)).toBe(0); expect(deep(r, 4, -2.6)).toBe(0);
        const q = new Ruts();
        roll(q, TRACK.yaw + Math.PI / 2, 0, 1);
        expect(deep(q, 4, 0.5)).toBeGreaterThan(0.4); expect(deep(q, 6, -2)).toBe(0);
    });
    it('fill in again, and none lie off the track', () => {
        const r = new Ruts();
        roll(r, TRACK.yaw, 1, 0);
        r.press(TRACK.x + 500, TRACK.z, 0, 0);
        for (let i = 0; i < 36 * 90; i++) r.settle();
        expect(r.data.some((d) => d > 0)).toBe(false);
    });
});
