import { afterEach, describe, expect, it } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { sampleTrains } from '@elmhood/protocol';
import { callTrips, forceHour, prepRoute, swedish, tripPose, tripsAt, type Pose, type RouteSpec } from './schedule.ts';

const flat = () => 140;
// platform '1' (wait line along z) -> 100 m west, and a town route
const specs: RouteSpec[] = [
    { id: 'p1-a', platform: '1', wait: [[10, -20], [10, 10]], pts: [[10, 140, -25], [0, 147, -30], [-90, 147, -30], [-100, 140, -35]], weight: 0.7 },
    { id: 'p1-b', platform: '1', wait: [[10, -20], [10, 10]], pts: [[10, 140, -25], [0, 147, -30], [-90, 147, -30], [-100, 140, -60]], weight: 0.3 },
    { id: 'town', platform: null, wait: [], pts: [[30, 140, -20], [0, 147, -30], [-100, 140, -35]], weight: 1 },
];
const routes = specs.map(prepRoute);
const platformOf = (t: string) => (t === '1' || t === '20' ? '1' : t === '2' || t === '3' ? '2' : null);

/** A weekday (Tuesday 2026-12-08) at hh:mm Swedish time (UTC+1 in winter). */
const at = (hh: number, mm = 0) => Date.UTC(2026, 11, 8, hh - 1, mm);
const call = (id: string, t: number, extra: Partial<TrainCall> = {}): TrainCall => ({
    id, ident: id, kind: 'oresund', product: 'Öresundståg', operator: 'x', from: 'a', to: 'b', dir: 'N', track: '1', arr: t, dep: t + 120000, ...extra,
});

afterEach(() => forceHour(null));

describe('commuters', () => {
    it('reads the Swedish clock', () => {
        expect(swedish(at(7, 30)).h).toBeCloseTo(7.5);
        expect(swedish(at(7, 30)).weekend).toBe(false);
        expect(swedish(Date.UTC(2026, 11, 12, 10)).weekend).toBe(true);
    });

    it('those waiting stand where they are when the train leaves later than its time', () => {
        const e = callTrips(call('e', at(16, 10)), routes, platformOf, flat).filter((t) => t.kind === 'depart');
        const held = callTrips(call('e', at(16, 10), { go: at(16, 20) }), routes, platformOf, flat).filter((t) => t.kind === 'depart');
        expect(held.length).toBe(e.length);
        held.forEach((t, i) => {
            expect([t.start, t.spot, t.speed, t.lane]).toEqual([e[i]!.start, e[i]!.spot, e[i]!.speed, e[i]!.lane]);
            expect(t.until).toBeGreaterThan(at(16, 20));
        });
        expect(tripsAt(at(16, 19), [call('e', at(16, 10), { go: at(16, 20) })], routes, platformOf, flat).filter((t) => t.kind === 'depart').length).toBe(e.length);
    });

    it('fills morning trains with arrivals and evening trains with departures', () => {
        const m = callTrips(call('m', at(7, 40)), routes, platformOf, flat);
        const e = callTrips(call('e', at(16, 10)), routes, platformOf, flat);
        const n = callTrips(call('n', at(12, 10)), routes, platformOf, flat);
        const count = (x: typeof m, k: string) => x.filter((t) => t.kind === k).length;
        expect(count(m, 'arrive')).toBeGreaterThanOrEqual(17);
        expect(count(m, 'depart')).toBeLessThanOrEqual(3);
        expect(count(e, 'depart')).toBeGreaterThanOrEqual(17);
        expect(count(e, 'arrive')).toBeLessThanOrEqual(3);
        expect(n.length).toBeLessThanOrEqual(6);
        // same every time (every client sees the same people)
        expect(callTrips(call('m', at(7, 40)), routes, platformOf, flat)).toEqual(m);
    });

    it('is quiet at weekends and ignores passing and freight trains', () => {
        const sat = Date.UTC(2026, 11, 12, 6, 40);
        expect(callTrips(call('s', sat), routes, platformOf, flat).length).toBeLessThanOrEqual(5);
        expect(callTrips(call('p', at(7, 40), { pass: true }), routes, platformOf, flat)).toEqual([]);
        expect(callTrips(call('f', at(7, 40), { kind: 'freight' }), routes, platformOf, flat)).toEqual([]);
        expect(callTrips(call('x', at(7, 40), { track: '2' }), routes, platformOf, flat)).toEqual([]); // no route for platform 2
    });

    it('walks arrivals from the platform to the far end, and departures back to wait for the train', () => {
        const ta = at(7, 40);
        const trips = callTrips(call('m', ta), routes, platformOf, flat);
        const p: Pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, visible: false };
        const a = trips.find((t) => t.kind === 'arrive')!;
        expect(tripPose(a, ta, p).visible).toBe(false);                 // still on the train
        tripPose(a, a.start + 1, p);
        expect(p.visible).toBe(true);
        expect(Math.hypot(p.x - a.spot![0], p.z - a.spot![2])).toBeLessThan(0.5);
        tripPose(a, a.until - 1, p);
        const end = a.route.pts[a.route.pts.length - 1];
        expect(Math.hypot(p.x - end[0], p.z - end[2])).toBeLessThan(0.6);
        expect(tripPose(a, a.until + 1, p).visible).toBe(false);        // gone into the office
        // moving smoothly: no jumps between frames
        let last: [number, number] | null = null, worst = 0;
        for (let t = a.start; t < a.until; t += 50) {
            tripPose(a, t, p);
            if (last) worst = Math.max(worst, Math.hypot(p.x - last[0], p.z - last[1]));
            last = [p.x, p.z];
        }
        expect(worst).toBeLessThan(0.15);

        const e = callTrips(call('e', at(16, 10)), routes, platformOf, flat).find((t) => t.kind === 'depart')!;
        const td = at(16, 12);
        tripPose(e, td - 20000, p);                                       // waiting on the platform
        expect(p.visible).toBe(true);
        expect(p.speed).toBe(0);
        expect(Math.hypot(p.x - e.spot![0], p.z - e.spot![2])).toBeLessThan(0.5);
        expect(tripPose(e, td + 11000, p).visible).toBe(false);          // boarded
        tripPose(e, e.start + 1, p);                                      // starts at the far end
        const far = e.route.pts[e.route.pts.length - 1];
        expect(Math.hypot(p.x - far[0], p.z - far[2])).toBeLessThan(0.6);
    });

    it('has a crowd in the rush hour and few people at night, with the sample timetable', () => {
        const count = (hh: number, mm: number) => tripsAt(at(hh, mm), sampleTrains(at(hh, mm)), routes, platformOf, flat).length;
        let morning = 0, noon = 0, night = 0;
        for (let m = 0; m < 60; m += 5) { morning += count(7, m); noon += count(12, m); night += count(23, m); }
        expect(morning).toBeGreaterThan(3 * noon);
        expect(night).toBe(0);
    });

    it('can be forced to the rush hour (dev)', () => {
        forceHour(7.5);
        expect(swedish(Date.UTC(2026, 11, 12, 22)).h).toBe(7.5);
    });
});
