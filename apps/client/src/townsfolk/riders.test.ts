import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import { prepare, schedOf, serviceBase, type Live } from '@elmhood/buses';
import { comeFrom, detour, layPath, pathAt, prepNet, Router, type NetJson, type Spot } from '@elmhood/walk';
import { aboardAt, AHEAD, busy, callsNear, comers, howMany, kerbVertex, leavers, MOST, paceTo, TURN, waitSpots, type Boarding, type Call } from './riders.ts';
import { peopleMaker } from './plan.ts';
import { wayAt } from './town.ts';

const p = prepare(timetable as unknown as BusTimetable);
const live: Live = { delay: new Map(), canceled: new Set() };
// a Tuesday morning with the timetable's buses
const date = p.tt.dates.find((d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 2)!;
const at = (h: number) => serviceBase(date) + h * 3_600_000;
const all = (h: number, l = live) => callsNear(p, at(h), l, 0, 0, 1e5);

describe('who takes the bus', () => {
    it('comes for the buses that are due, and not for one that has gone', () => {
        const l = all(7.5);
        expect(l.length).toBeGreaterThan(10);
        for (const c of l) {
            expect(c.due - at(7.5)).toBeLessThan(AHEAD + 180_000);
            expect(c.due - at(7.5)).toBeGreaterThan(-240_001);
        }
        expect(new Set(l.map((c) => c.id)).size).toBe(l.length);
    });
    it('knows of late buses and cancelled ones', () => {
        const c = all(7.5).find((q) => q.due < at(7.5) + 60_000)!;
        const later = c.due + 270_000, ids = (l: Live) => callsNear(p, later, l, 0, 0, 1e5).map((q) => q.id);
        expect(ids(live)).not.toContain(c.id);
        expect(ids({ ...live, delay: new Map([[c.key, 300]]) })).toContain(c.id);
        expect(ids({ delay: new Map([[c.key, 300]]), canceled: new Set([c.key]) })).not.toContain(c.id);
    });
    it('is a few, most in the rush hours and at the station, none at night', () => {
        const mean = (h: number, off: boolean) => { const l = all(h); return l.reduce((n, c) => n + howMany(p, c, off), 0) / l.length; };
        for (const c of all(7.5)) expect(howMany(p, c, false)).toBeLessThanOrEqual(MOST);
        expect(mean(7.5, false)).toBeGreaterThan(0.4);
        expect(mean(7.5, false)).toBeLessThan(2.5);
        expect(mean(7.5, false)).toBeGreaterThan(mean(11, false));
        expect(busy(at(2))).toBe(0);
        const calls = [7, 7.5, 8, 15, 16].flatMap((h) => all(h)), name = (c: Call) => p.tt.stops[schedOf(p, c.trip).stop[c.k]!]!.name;
        const of = (l: Call[]) => l.reduce((n, c) => n + howMany(p, c, false), 0) / l.length;
        expect(of(calls.filter((c) => name(c).includes('station')))).toBeGreaterThan(1.5 * of(calls.filter((c) => !name(c).includes('station'))));
    });
    it('is through the door before it shuts', () => {
        // the last one, from the farthest spot
        expect(0.4 + 1 + (MOST - 1) * 1.25 + 6 / 1.35).toBeLessThan(14);
        expect(paceTo(4, 10)).toBe(1.35);
        expect(paceTo(4, 3)).toBeGreaterThan(2);
        expect(paceTo(9, 0.5)).toBeLessThan(3.3);
        for (let i = 1; i < MOST; i++) expect(TURN(i)).toBeGreaterThan(TURN(i - 1) + 1);
    });
});

// a street along x with a bus going east on it (z 0), a pavement south of it (z 4) and one north of it (z -5), and homes at both ends
const points = [[-150, 4], [0, 4], [150, 4], [-150, 14], [150, 14], [0, -5]];
const json: NetJson = {
    v: points.flatMap(([x, z], i) => [(x! - (points[i - 1]?.[0] ?? 0)) * 100, (z! - (points[i - 1]?.[1] ?? 0)) * 100]),
    lift: points.map(() => 15), y: [], kinds: [[100, 0, 0]], e: [0, 1, 0, 0, 3, 0, 1, 1, 0, 1, 2, 0],
    places: [{ id: '', k: 'home', v: 3, w: 1 }, { id: '', k: 'home', v: 4, w: 1 }],
};
const net = prepNet(json), person = peopleMaker(net, 10);
const call: Call = { id: 'x|d:3', key: 'x|d', trip: 0, base: 0, k: 3, due: 1e9, x: 0, z: 0, dx: 1, dz: 0, last: false, first: false };

describe('a stop', () => {
    it('is reached by the pavement on its own side', () => expect(kerbVertex(net, call)).toBe(1));
    it('has room for all on that side, apart, and off what stands there', () => {
        const spots = waitSpots(call, MOST, (x) => (Math.abs(x + 1) < 0.5 ? null : 0.15));
        expect(spots.length).toBe(MOST);
        for (const [i, s] of spots.entries()) {
            expect(s.z).toBeGreaterThan(2.6);                 // clear of the bus, 1.3 m wide each way
            expect(s.x).toBeLessThan(0);
            expect(Math.abs(s.x + 1)).toBeGreaterThanOrEqual(0.5);
            for (const o of spots.slice(0, i)) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan(0.7);
            // facing the road, more or less
            expect(-Math.cos(s.yaw)).toBeLessThan(-0.7);
        }
        expect(waitSpots(call, MOST, () => null)).toEqual([]);
    });
    it('has them there before the bus is due, on their spots', () => {
        const spots = waitSpots(call, 3, () => 0.15), l = comers(net, person, 500, call, 1, spots, 5000);
        expect(l.length).toBe(3);
        for (const [i, w] of l.entries()) {
            const route = [...new Router(net).route(w.from, 1)!, ...new Router(net).route(1, w.to)!.slice(1)];
            const path = detour(layPath(net, new Router(net), route, 0), (route.length - 1) / 2, w.stand!.x, w.stand!.z, 0.15), o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
            const s = path.cum[(route.length - 1) / 2 + 1]!, there = w.start + (s / w.speed) * 1000;
            expect(there).toBeLessThan(call.due + 5000 - 30_000);
            pathAt(path, wayAt({ w, pause: { s, ms: w.until! - there, yaw: 0 } }, call.due), o);
            expect([o.x, o.z]).toEqual([spots[i]!.x, spots[i]!.z]);
            expect(o.lift).toBeCloseTo(0.15, 5);
        }
        expect(comers(net, person, 500, call, 1, spots, 5000)).toEqual(l);
    });
    it('is walked from by those who get off, out of the door', () => {
        const l = leavers(net, person, 500, call, 1, 2, { x: -5, y: 0.15, z: 1 }, 1000);
        expect(l.map((w) => w.start)).toEqual([1000 + TURN(0) * 1000, 1000 + TURN(1) * 1000]);
        const path = comeFrom(layPath(net, new Router(net), new Router(net).route(l[0]!.from, l[0]!.to)!, 0), -5, 1, 0.15), o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        pathAt(path, 0, o);
        expect([o.x, o.z]).toEqual([-5, 1]);
        pathAt(path, path.len, o);
        expect(Math.abs(o.x)).toBe(150);
        expect(path.cum[1]).toBeCloseTo(Math.hypot(5, 3), 6);
    });
});

it('steps aboard by way of the kerb before the door, up to the floor', () => {
    const o: Boarding = { x: 0, y: 0, z: 0, yaw: 0, left: 0 }, spot = { x: -3, y: 0.15, z: 3 }, out = { x: 0, y: 0.15, z: 1.9 }, within = { x: 0, y: 0.3, z: 0.8 };
    let was = { ...spot };
    for (let g = 0; g < 4.5; g += 0.05) {
        aboardAt(spot, out, within, g, o);
        expect(Math.hypot(o.x - was.x, o.z - was.z)).toBeLessThan(0.051);
        was = { x: o.x, y: o.y, z: o.z };
    }
    expect(o).toMatchObject({ x: 0, y: 0.3, z: 0.8, left: 0 });
});
