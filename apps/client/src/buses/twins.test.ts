// Twins: two trips of a line that call at the same stops at the same minute (an extra bus beside the
// timetabled one). One is on the boards; the other is drawn following it, by a fixed order.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import { departures, LENGTH, pointAt, prepare, runsAt, seenAt, serviceBase, tripsOn, TWIN_LAG, type Live } from '@elmhood/buses';

const tt = timetable as unknown as BusTimetable;
const p = prepare(tt);
const none: Live = { delay: new Map(), canceled: new Set() };
const DATE = tt.dates.find((d) => d >= '20261215' && new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 3)!;
const di = p.dateIdx.get(DATE)!, on = tripsOn(p, di);
/** the twins running that day: [lead, follower] */
const pairs = on.flatMap((i) => p.leads[i].filter((j) => on.includes(j)).map((j) => [j, i] as const));

describe('twin trips', () => {
    it('are found by line and stop times, and ordered by trip id', () => {
        expect(pairs.length).toBeGreaterThan(0);
        for (const [a, b] of pairs) {
            expect(tt.trips[a].r).toBe(tt.trips[b].r);
            expect(tt.trips[a].id < tt.trips[b].id).toBe(true);
        }
        // the same trip in another part of the year is no twin on a day it doesn't run
        expect(p.leads.flat().length).toBeGreaterThan(pairs.length);
    });

    it('are on the board once', () => {
        for (const [a, b] of pairs) {
            const c = tt.trips[b].c, k = c.findIndex((v, i) => i % 4 === 0 && v >= 0 && i < c.length - 4);
            const stop = c[k], t = serviceBase(DATE) + (c[k + 2] - 120) * 1000;
            const list = departures(p, new Set([stop]), t, none, 20, 600000);
            const same = list.filter((d) => d.trip === tt.trips[a] || d.trip === tt.trips[b]);
            expect(same.map((d) => d.trip.id)).toEqual([tt.trips[a].id]);
        }
    });

    it('the second follows the first a bus length and more back, at stops and on the road', () => {
        const at = { x: 0, z: 0, dx: 0, dz: 0 }, bt = { ...at };
        for (const [a, b] of pairs) {
            const len = tt.routes[tt.trips[a].r].town ? LENGTH.town : LENGTH.regional;
            let both = 0, closest = Infinity;
            const c = tt.trips[b].c;
            for (let tau = c[1] - 200; tau < c[c.length - 3] + 200; tau += 1) {
                const t = serviceBase(DATE) + tau * 1000, seen = seenAt(p, t, none);
                const A = seen.find((x) => x.run.trip === a), B = seen.find((x) => x.run.trip === b);
                if (!A || !B) continue;
                both++;
                pointAt(p.lines[tt.trips[a].sh], A.s, at); pointAt(p.lines[tt.trips[b].sh], B.s, bt);
                closest = Math.min(closest, Math.hypot(at.x - bt.x, at.z - bt.z));
            }
            expect(both).toBeGreaterThan(60);
            // door to door: never inside one another (a bus length), and a gap at a stop
            expect(closest).toBeGreaterThan(len);
        }
    });

    it('a twin whose lead is cancelled runs on its own time', () => {
        const [a, b] = pairs[0];
        const t = serviceBase(DATE) + (tt.trips[b].c[2] + 60) * 1000;
        const lag = (live: Live) => runsAt(p, t, live).find((r) => r.trip === b)?.delay;
        expect(lag(none)).toBe(TWIN_LAG);
        expect(lag({ delay: new Map(), canceled: new Set([`${a}|${DATE}`]) })).toBe(0);
    });

    it('where the first ends and the twin drives on, the twin\'s departure is on the board', () => {
        // a made-up pair: the lead cut short at the twin's third stop in town, where it only arrives
        const [a, b] = pairs[0];
        const c = tt.trips[b].c, stops = c.flatMap((v, i) => (i % 4 === 0 && v >= 0 && i < c.length - 4 ? [i] : []));
        const k = stops[2], stop = c[k];
        const cut: BusTimetable = { ...tt, trips: tt.trips.map((t, i) => (i === a ? { ...t, c: t.c.slice(0, t.c.findIndex((v, j) => j % 4 === 0 && v === stop) + 4) } : t)) };
        const q = prepare(cut);
        expect(q.leads[b]).toContain(a);
        const t = serviceBase(DATE) + (c[k + 2] - 120) * 1000;
        const at = (stop: number) => departures(q, new Set([stop]), t, none, 20, 600000).filter((d) => d.trip === cut.trips[a] || d.trip === cut.trips[b]).map((d) => d.trip.id);
        expect(at(stop)).toEqual([tt.trips[b].id]);
    });
});
