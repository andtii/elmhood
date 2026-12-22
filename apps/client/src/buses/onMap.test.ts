// The buses on the map: from the same plan as the buses in the streets, with what a tap shows.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import dioTt from '../../../../town/areas/dio/buses.json';
import { placeBus, prepare, schedOf, seenAt, serviceBase, LENGTH, type Live, type Place } from '@elmhood/buses';
import { busCard, busMarks, busSources, lateText } from './onMap.ts';

const p = prepare(timetable as unknown as BusTimetable);
const dio = prepare(dioTt as unknown as BusTimetable);
const none: Live = { delay: new Map(), canceled: new Set() };
/** a Tuesday in the timetable, at hh:mm Swedish time */
const DATE = p.tt.dates.find((d) => d >= '20261215' && new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 2)!;
const at = (h: number, m = 0) => serviceBase(DATE) + (h * 60 + m) * 60000;

describe('the buses on the map', () => {
    it('are every bus the streets draw, each mark on its bus, facing the way it drives', () => {
        for (const t of [at(7, 40), at(12, 5), at(16, 30)]) {
            const seen = seenAt(p, t, none), marks = busMarks(p, t, none, '');
            expect(marks.length).toBe(seen.length);
            expect(marks.length).toBeGreaterThan(0);
            const place: Place = { ax: 0, az: 0, bx: 0, bz: 0 };
            for (const [i, s] of seen.entries()) {
                const m = marks[i]!, sc = schedOf(p, s.run.trip);
                const len = p.tt.routes[p.tt.trips[s.run.trip].r]!.town ? LENGTH.town : LENGTH.regional;
                placeBus(sc.line, s.s, len, s.side, place);
                const mid = [(place.ax + place.bx) / 2, (place.az + place.bz) / 2];
                expect(Math.hypot(m.x - mid[0], m.z - mid[1])).toBeLessThan(len / 2 + s.side + 1);
                // facing from its rear axle to its front one
                const fx = place.ax - place.bx, fz = place.az - place.bz, fl = Math.hypot(fx, fz);
                if (fl > 1 && !s.side) expect((m.dx * fx + m.dz * fz) / fl).toBeGreaterThan(0.7);
                expect(Math.hypot(m.dx, m.dz)).toBeCloseTo(1, 5);
                expect(m.key).toBe(s.run.key);
            }
        }
    });

    it('name the line, where it goes and the stop it comes to next, ahead of it', () => {
        const t = at(12, 5);
        const marks = busMarks(p, t, none, '');
        for (const [i, s] of seenAt(p, t, none).entries()) {
            const m = marks[i]!, sc = schedOf(p, s.run.trip);
            expect(m.line).toBe(p.tt.routes[p.tt.trips[s.run.trip].r]!.short);
            expect(m.head.length).toBeGreaterThan(0);
            if (!m.next) continue;
            // the next stop is one of its own, where it stands or still ahead of it
            const k = sc.stop.findIndex((st, j) => st >= 0 && p.tt.stops[st]!.name === m.next && (m.standing || sc.s[j] > s.pose.s));
            expect(k).toBeGreaterThanOrEqual(0);
        }
    });

    it('say how late a bus is from the live feed, and "timetable" for the others', () => {
        const t = at(12, 5), first = busMarks(p, t, none, '')[0]!;
        const live: Live = { delay: new Map([[first.key, 180]]), canceled: new Set() };
        const marks = busMarks(p, t, live, '');
        const late = marks.find((m) => m.key === first.key)!;
        expect(late.live).toBe(true);
        expect(late.delay).toBeGreaterThanOrEqual(180);
        expect(busCard(late)).toContain('3 min sen (realtid)');
        for (const m of marks) if (m.key !== first.key) { expect(m.live).toBe(false); expect(busCard(m)).toContain('enligt tidtabellen'); }
        // a cancelled run isn't on the map
        const gone: Live = { delay: new Map(), canceled: new Set([first.key]) };
        expect(busMarks(p, t, gone, '').some((m) => m.key === first.key)).toBe(false);
    });

    it('are there in the other towns too, each with its town', () => {
        const d = dio.tt.dates.find((x) => x >= '20261215' && new Date(Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8))).getUTCDay() === 2)!;
        const marks = Array.from({ length: 24 }, (_, k) => busMarks(dio, serviceBase(d) + (7 + k / 2) * 3600000, none, 'dio')).flat();
        expect(marks.length).toBeGreaterThan(0);
        for (const m of marks) expect(m.town).toBe('dio');
    });

    it('words a delay as a person would', () => {
        expect(lateText(10)).toBe('i tid');
        expect(lateText(-29)).toBe('i tid');
        expect(lateText(150)).toBe('3 min sen');
        expect(lateText(-70)).toBe('1 min före');
    });

    it('know every timetable there is, each with the box its buses drive in', async () => {
        const src = busSources();
        expect(src.map((x) => x.key)).toEqual(['', 'dio', 'liatorp', 'eneryda', 'virestad', 'haradsback', 'delary', 'goteryd', 'pjatteryd', 'line:129', 'line:130', 'line:148', 'line:149', 'line:562', 'line:123-157']);
        for (const x of src) expect(x.maxX > x.minX && x.maxZ > x.minZ).toBe(true);
        expect((await src.find((x) => x.key === 'dio')!.load()).stops.length).toBeGreaterThan(0);
    });
});
