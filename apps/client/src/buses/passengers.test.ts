import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import { prepare, schedOf, serviceBase } from '@elmhood/buses';
import timetable from '../../../../town/buses.json';
import { busy, changeAt, sitting } from './passengers.ts';

const p = prepare(timetable as unknown as BusTimetable), trips = p.tt.trips.map((_, i) => i).filter((i) => i % 7 === 0);

describe('who gets on and off a bus', () => {
    it('is the difference between who sat in it before the stop and after', () => {
        let on = 0, off = 0, stops = 0;
        for (const t of trips) {
            const key = `${t}|20261223`, n = schedOf(p, t).stop.length;
            for (let k = 0; k < n; k++) {
                const c = changeAt(p, t, key, k), before = sitting(p, t, key, k, -1).length, after = k === n - 1 ? sitting(p, t, key, k, 1).length : sitting(p, t, key, k + 1, -1).length;
                expect(after).toBe(before - c.off.length + c.on.length);
                on += c.on.length; off += c.off.length; stops++;
            }
        }
        expect(on / stops).toBeGreaterThan(0.6); expect(on / stops).toBeLessThan(3);
        expect(off / stops).toBeGreaterThan(0.6);
    });
    it('is more in the rush hours than in the middle of the day, and least late', () => {
        const mean = (from: number, to: number) => { let n = 0, k = 0; p.tt.trips.forEach((_, t) => { const { dep, stop } = schedOf(p, t); if (dep[0]! < from * 3600 || dep[0]! > to * 3600) return; for (let i = 1; i < stop.length; i++) { n += sitting(p, t, `${t}|20261216`, i, -1).length; k++; } }); return n / k; };
        expect(mean(7, 8.4)).toBeGreaterThan(1.3 * mean(9, 12.5));
        expect(mean(7, 8.4)).toBeLessThan(13);
        expect(busy(serviceBase('20261216') + 2 * 3_600_000)).toBe(0);
        expect(busy(serviceBase('20261219') + 8 * 3_600_000)).toBeLessThan(0.5);
    });
    it('is everybody at the ends of a trip in town', () => {
        const t = trips.find((i) => { const { stop } = schedOf(p, i); return stop[0]! >= 0 && stop.at(-1)! >= 0; })!, key = `${t}|20261223`, last = schedOf(p, t).stop.length - 1;
        expect(changeAt(p, t, key, 0).off).toEqual([]);
        expect(changeAt(p, t, key, 0).on.length).toBe(sitting(p, t, key, 1, -1).length);
        expect(changeAt(p, t, key, last).on).toEqual([]);
        expect(changeAt(p, t, key, last).off.length).toBe(sitting(p, t, key, last, -1).length);
    });
});
