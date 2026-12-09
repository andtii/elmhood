import { describe, expect, it } from 'vitest';
import { CalmRule, FADE_AFTER, WAKE_AFTER } from './calm.ts';
import { atStation, nearStop, segDist } from './context.ts';

describe('calm mode', () => {
    const run = (r: CalmRule, from: number, to: number, moving: boolean, extra: { pointerAt?: number; busy?: boolean } = {}) => {
        let c = false;
        for (let t = from; t <= to; t += 100) c = r.step({ now: t, moving, pointerAt: extra.pointerAt ?? -1e9, busy: extra.busy ?? false });
        return c;
    };

    it('fades after walking a while and comes back soon after stopping', () => {
        const r = new CalmRule();
        expect(run(r, 0, FADE_AFTER - 200, true)).toBe(false);
        expect(run(r, FADE_AFTER - 100, FADE_AFTER + 200, true)).toBe(true);
        const stop = FADE_AFTER + 300;
        expect(run(r, stop, stop + WAKE_AFTER - 200, false)).toBe(true);
        expect(run(r, stop + WAKE_AFTER - 100, stop + WAKE_AFTER + 100, false)).toBe(false);
    });

    it('a short stop does not wake it, a moving mouse or an open panel does at once', () => {
        const r = new CalmRule();
        run(r, 0, 4000, true);
        expect(run(r, 4100, 4300, false)).toBe(true);
        expect(run(r, 4400, 4600, true)).toBe(true);
        expect(r.step({ now: 4700, moving: true, pointerAt: 4650, busy: false })).toBe(false);
        expect(run(r, 4800, 4800 + FADE_AFTER - 200, true, { pointerAt: 4650 })).toBe(false);
        expect(run(r, 4800 + FADE_AFTER - 100, 9000, true, { pointerAt: 4650 })).toBe(true);
        expect(r.step({ now: 9100, moving: true, pointerAt: -1e9, busy: true })).toBe(false);
    });
});

describe('what is near', () => {
    const platforms = [{ a: [-32.74, 210.17] as [number, number], b: [11.41, -37.78] as [number, number] }];

    it('measures to a segment, its ends included', () => {
        expect(segDist(5, 5, [0, 0], [10, 0])).toBeCloseTo(5);
        expect(segDist(-3, 4, [0, 0], [10, 0])).toBeCloseTo(5);
    });

    it('is at the station on the platforms and on the square, not across town', () => {
        expect(atStation(0, 0, platforms, [74, -60])).toBe(true);
        expect(atStation(74, -60, [], [74, -60])).toBe(true);
        expect(atStation(600, -400, platforms, [74, -60])).toBe(false);
    });

    it('names the nearest bus stop in reach', () => {
        const stops = [{ name: 'Torget', x: 0, z: 0 }, { name: 'Stationen', x: 20, z: 0 }];
        expect(nearStop(14, 0, stops)).toBe('Stationen');
        expect(nearStop(200, 0, stops)).toBe('');
    });
});
