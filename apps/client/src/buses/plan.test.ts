// Bus positions as a pure function of the timetable (town/buses.json), the live feed and time.
import { describe, expect, it } from 'vitest';
import type { BusLive, BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import {
    prepare, poseOf, schedOf, headAt, serviceBase, stockholmDate, trapezoid, liveDelays, runsAt, departures, pointAt, hms,
    delayAt, EASE_RATE, EASE_WAIT, MIN_DWELL, type Live, LAYOVER, type BusPose,
} from './plan.ts';

const tt = timetable as unknown as BusTimetable;
const p = prepare(tt);
const pose = (): BusPose => ({ s: 0, v: 0, stop: -1, standing: false });
const DATE = tt.dates.find((d) => d >= '20261215' && new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 2)!;
const di = p.dateIdx.get(DATE)!;
const station = new Set(tt.stops.map((s, i) => (s.name === 'Älmhult station' ? i : -1)).filter((i) => i >= 0));

describe('Swedish service days', () => {
    it('starts at local midnight in winter and on the DST change day', () => {
        expect(new Date(serviceBase('20261209')).toISOString()).toBe('2026-12-08T23:00:00.000Z');
        expect(new Date(serviceBase('20270328')).toISOString()).toBe('2027-03-27T22:00:00.000Z');  // noon CEST - 12 h
        expect(stockholmDate(Date.parse('2026-12-08T23:30:00Z'))).toBe('20261209');
        expect(hms(25 * 3600 + 61)).toBe('25:01:01');
    });
});

describe('the timetable', () => {
    it('has town lines 1-3 and regional lines through Älmhult on a weekday', () => {
        const lines = new Set(p.tt.trips.filter((t) => tt.services[t.svc].includes(di)).map((t) => tt.routes[t.r].short));
        for (const l of ['1', '2', '3', '123', '157']) expect(lines.has(l)).toBe(true);
        expect(station.size).toBeGreaterThan(3);
    });
});

describe('poses', () => {
    it('speed profile covers the segment and stops at both ends', () => {
        expect(trapezoid(0, 0.3, 0.3).u).toBe(0);
        expect(trapezoid(1, 0.3, 0.3).u).toBeCloseTo(1, 9);
        expect(trapezoid(0.5, 0.3, 0.3).u).toBeCloseTo(0.5, 9);
        expect(trapezoid(0, 0.3, 0.3).v).toBe(0);
        expect(trapezoid(1, 0.3, 0.3).v).toBeCloseTo(0, 9);
        expect(trapezoid(0.5, 0, 0).v).toBeCloseTo(1, 9);
    });

    it('every trip moves forward along its shape, stands at its stops, and stays on the shape', () => {
        for (let ti = 0; ti < tt.trips.length; ti++) {
            const sc = schedOf(p, ti), line = p.lines[tt.trips[ti].sh];
            const o = pose();
            let last = -1;
            for (let tau = sc.from; tau <= sc.to; tau += 7) {
                expect(poseOf(sc, tau, o)).toBe(true);
                expect(o.s).toBeGreaterThanOrEqual(last - 1e-6);
                expect(o.s).toBeLessThanOrEqual(line.len + 1);
                expect(o.v).toBeLessThan(28);             // < 100 km/h at the peak of a hop
                last = o.s;
            }
            for (let k = 0; k < sc.stop.length; k++) {
                if (sc.stop[k] < 0) continue;
                expect(sc.dep[k] - sc.arr[k]).toBeGreaterThanOrEqual(MIN_DWELL - 1e-9);
                expect(poseOf(sc, (sc.arr[k] + sc.dep[k]) / 2, o)).toBe(true);
                expect(o.standing).toBe(true);
                expect(o.stop).toBe(sc.stop[k]);
            }
            expect(poseOf(sc, sc.from - 1, o)).toBe(false);
            expect(poseOf(sc, sc.to + 1, o)).toBe(false);
        }
    });

    it('a trip starting in town waits at its first stop before it leaves', () => {
        const ti = tt.trips.findIndex((t) => t.c[0] >= 0);
        const sc = schedOf(p, ti);
        expect(sc.from).toBe(sc.arr[0] - LAYOVER);
        const o = pose();
        poseOf(sc, sc.from + 10, o);
        expect(o.standing && o.s === sc.s[0]).toBe(true);
    });
});

describe('live delays', () => {
    // a trip that departs from the station (stop B) on DATE
    const B = tt.stops.findIndex((s) => s.name === 'Älmhult station' && s.code === 'B');
    const ti = tripsOnWith(B);
    const trip = tt.trips[ti];
    const k = callIndex(trip.c, B);
    const base = serviceBase(DATE);
    const route = tt.routes[trip.r].id;

    function tripsOnWith(stop: number) {
        return p.tt.trips.findIndex((t) => tt.services[t.svc].includes(di) && callIndex(t.c, stop) >= 0);
    }
    function callIndex(c: number[], stop: number) {
        for (let i = 0; i < c.length / 4 - 1; i++) if (c[4 * i] === stop) return i;
        return -1;
    }
    const live = (vehicles: BusLive['vehicles'], updates: BusLive['updates'] = []): BusLive =>
        ({ source: 'live', now: base + trip.c[4 * k + 2] * 1000, updated: 0, note: '', vehicles, updates });

    it('a bus still at its stop five minutes after departure is five minutes late', () => {
        const sc = schedOf(p, ti);
        const t = base + (sc.dep[k] + 300) * 1000;
        // GTFS position of station B (stops.txt), where the bus stands
        const l = liveDelays(p, live([{ trip: trip.id, route, start: hms(trip.start), date: DATE, vehicle: 'x', lat: 56.550837, lon: 14.137954, bearing: -1, speed: 0, t }]));
        expect(l.delay.get(`${ti}|${DATE}`)).toBeCloseTo(300, 0);
        // and is drawn standing there
        const runs = runsAt(p, t, l).filter((r) => r.trip === ti);
        expect(runs.length).toBe(1);
        const o = pose();
        poseOf(sc, (t - runs[0].base) / 1000 - runs[0].delay, o);
        expect(o.standing).toBe(true);
        expect(o.stop).toBe(B);
    });

    it('matches by route and start time when the trip id changed', () => {
        const sc = schedOf(p, ti);
        const t = base + (sc.dep[k] + 120) * 1000;
        const l = liveDelays(p, live([{ trip: 'other-feed-version', route, start: hms(trip.start), date: DATE, vehicle: 'x', lat: 56.550837, lon: 14.137954, bearing: -1, speed: 0, t }]));
        expect(l.delay.get(`${ti}|${DATE}`)).toBeCloseTo(120, 0);
    });

    it('a far-away fix is ignored; a TripUpdates time at a town stop sets the delay', () => {
        const t = base + trip.c[4 * k + 2] * 1000;
        const stopId = tt.stops[B].id;
        const l = liveDelays(p, live(
            [{ trip: trip.id, route, start: hms(trip.start), date: DATE, vehicle: 'x', lat: 56.88, lon: 14.81, bearing: -1, speed: 9, t }],
            [{ trip: trip.id, stop: stopId, time: base + (trip.c[4 * k + 1] + 240) * 1000, delay: 0, canceled: false }]));
        expect(l.delay.get(`${ti}|${DATE}`)).toBeCloseTo(240, 0);
    });

    it("a page that has just come eases from the fix before, from when every page can have the reply", () => {
        const sc = schedOf(p, ti), key = `${ti}|${DATE}`;
        const t0 = base + (sc.dep[k] + 60) * 1000, t1 = base + (sc.dep[k] + 300) * 1000;
        // still at the stop a minute late, then five: the fix before it says 60 s, this one 300 s
        const reply = { ...live([{ trip: trip.id, route, start: hms(trip.start), date: DATE, vehicle: 'x', lat: 56.550837, lon: 14.137954, bearing: -1, speed: 0, t: t1, plat: 56.550837, plon: 14.137954, pt: t0 }]), updated: t1 + 30000 };
        const l = liveDelays(p, reply), start = reply.updated + EASE_WAIT;
        expect(l.delay.get(key)).toBeCloseTo(300, 0);
        expect(delayAt(l, key, t1)).toBeCloseTo(60, 0);
        expect(delayAt(l, key, start)).toBeCloseTo(60, 0);
        expect(delayAt(l, key, start + 100000)).toBeCloseTo(60 + 100 * EASE_RATE, 0);
        expect(delayAt(l, key, start + 2000000)).toBeCloseTo(300, 0);
        expect(runsAt(p, start + 100000, l).find((r) => r.trip === ti)?.delay).toBeCloseTo(60 + 100 * EASE_RATE, 0);
        // without a fix before it, the delay is as it says at once
        const n = liveDelays(p, live([{ trip: trip.id, route, start: hms(trip.start), date: DATE, vehicle: 'x', lat: 56.550837, lon: 14.137954, bearing: -1, speed: 0, t: t1 }]));
        expect(delayAt(n, key, t1)).toBeCloseTo(300, 0);
    });

    it('a new prediction is eased in from the one before it', () => {
        const key = `${ti}|${DATE}`, stopId = tt.stops[B].id, at = base + trip.c[4 * k + 1] * 1000;
        const reply = { ...live([], [{ trip: trip.id, stop: stopId, time: at + 240000, delay: 0, canceled: false, ptime: at + 120000, pdelay: 0, pat: at }]), updated: at };
        const l = liveDelays(p, reply), start = at + EASE_WAIT;
        expect(delayAt(l, key, start)).toBeCloseTo(120, 0);
        expect(delayAt(l, key, start + 200000)).toBeCloseTo(120 + 200 * EASE_RATE, 0);
        expect(delayAt(l, key, start + 600000)).toBeCloseTo(240, 0);
    });

    it('replies as a page gets them (old fixes, the server every 2 min, the page every 20 s): the delay never moves faster than EASE_RATE', () => {
        const key = `${ti}|${DATE}`, sc = schedOf(p, ti), t0 = base + (sc.from - 600) * 1000;
        // the bus's true delay: on time, 4 min late, 30 s late, then it drops out of the feed (back to the timetable)
        const truth = (t: number) => (t < t0 + 900e3 ? 0 : t < t0 + 1500e3 ? 240 : t < t0 + 2100e3 ? 30 : null);
        const at = 56.550837, on = 14.137954;
        // the server takes in a reply every 120 s, its fixes 45 s old; it keeps each trip's fix before
        const replies: BusLive[] = [];
        let last: { t: number; d: number } | null = null;
        for (let u = t0; u < t0 + 2700e3; u += 120e3) {
            const t = u - 45e3, d = truth(t);
            // a fix that says delay d: a time at the stop d s after its departure there (the bus is standing: a time
            // window, so its own departure + d)
            const ups = d == null ? [] : [{ trip: trip.id, stop: tt.stops[B].id, time: base + (trip.c[4 * k + 1] + d) * 1000, delay: 0, canceled: false,
                ...(last && last.d !== d ? { ptime: base + (trip.c[4 * k + 1] + last.d) * 1000, pdelay: 0, pat: u } : {}) }];
            if (d != null && (!last || last.d !== d)) last = { t, d };
            replies.push({ source: 'live', now: u, updated: u, note: '', vehicles: [], updates: ups });
        }
        // the page polls every 20 s, from a moment of its own, and has the newest reply the server had then
        let l: Live | null = null, got = -1, prevD: number | null = null, moved = 0;
        for (let t = t0 + 7000; t < t0 + 2700e3; t += 1000) {
            if ((t - t0 - 7000) % 20000 === 0) {
                const r = replies.filter((x) => x.updated <= t).pop();
                const i = r ? replies.indexOf(r) : -1;
                if (i !== got) { l = liveDelays(p, r ?? null, l); got = i; }
            }
            if (!l) continue;
            const d = delayAt(l, key, t);
            if (prevD != null) { expect(Math.abs(d - prevD), `at ${(t - t0) / 1000} s`).toBeLessThanOrEqual(EASE_RATE + 1e-6); moved = Math.max(moved, Math.abs(d - prevD)); }
            prevD = d;
        }
        expect(moved).toBeGreaterThan(0.2);          // it did ease: 4 min on, back, and back to the timetable
    });

    it('canceled runs are not on the road and show as canceled on boards', () => {
        const t = base + trip.c[4 * k + 2] * 1000;
        const l = liveDelays(p, live([], [{ trip: trip.id, stop: '', time: 0, delay: 0, canceled: true }]));
        expect(runsAt(p, t - 5000, l).some((r) => r.trip === ti)).toBe(false);
        const d = departures(p, new Set([B]), t - 60000, l, 20).find((x) => x.trip === trip);
        expect(d && Number.isNaN(d.delay)).toBe(true);
    });
});

describe('boards', () => {
    it('lists the next departures from the station in time order', () => {
        const t = serviceBase(DATE) + 7.5 * 3600000;
        const list = departures(p, station, t, { delay: new Map(), canceled: new Set() }, 8);
        expect(list.length).toBe(8);
        for (let i = 1; i < list.length; i++) expect(list[i].time).toBeGreaterThanOrEqual(list[i - 1].time);
        expect(list[0].time).toBeGreaterThanOrEqual(t - 30000);
        expect(list.every((d) => d.head !== '')).toBe(true);
    });

    it('a school run through the station shows where it goes on to, not "Älmhult"', () => {
        const t = tt.trips.find((x) => x.head === 'Älmhult' && x.c.length / 4 >= 2
            && tt.stops[x.c[x.c.length - 4]]?.name === 'Haganässkolan')!;
        expect(t).toBeTruthy();
        const k = (() => { for (let i = 0; i < t.c.length; i += 4) if (tt.stops[t.c[i]]?.name === 'Älmhult station') return i / 4; return -1; })();
        expect(headAt(p, t, k)).toBe('Haganässkolan');
        expect(headAt(p, t, 0)).toBe('Älmhult');
    });

    it('stops are next to their shapes', () => {
        const o = { x: 0, z: 0, dx: 0, dz: 0 };
        const offs: number[] = [];
        for (const t of tt.trips) for (let i = 0; i < t.c.length; i += 4) {
            if (t.c[i] < 0) continue;
            pointAt(p.lines[t.sh], t.c[i + 3], o);
            const st = tt.stops[t.c[i]];
            offs.push(Math.hypot(o.x - st.x, o.z - st.z));
        }
        offs.sort((a, b) => a - b);
        expect(offs[Math.floor(offs.length / 2)]).toBeLessThan(10);
        expect(offs[offs.length - 1]).toBeLessThan(40);
    });
});
