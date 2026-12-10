import { describe, expect, it } from 'vitest';
import { at, dayOf, folkTime, LOOP, weekend } from './clock.ts';
import { prepNet, Router, type NetJson } from './net.ts';
import { byStart, peopleMaker, walksMaker, type Walk } from './plan.ts';
import { layPath, pathAt, roadClear, type Spot } from './walk.ts';

// A block with a pavement on both sides of a street: 0-1-2 (south side), 3-4-5 (north side), 100 m
// apart; crossings at 1-4 (a zebra, +2 m) and 0-3 (+60 m). Homes by 0 and 3, shop by 5, work by 2.
const points = [[0, 0], [100, 0], [200, 0], [0, -10], [100, -10], [200, -10], [0, 4], [200, -14], [200, 4], [0, -14]];
const net: NetJson = {
    v: points.flatMap(([x, z], i) => [(x - (points[i - 1]?.[0] ?? 0)) * 100, (z - (points[i - 1]?.[1] ?? 0)) * 100]),
    lift: points.map(() => 18), y: [], kinds: [[100, 0, 0], [100, 200, 1], [100, 6000, 1]],
    // a from the last a, b from a, kind
    e: [0, 1, 0, 1, 1, 0, 2, 1, 0, 1, 1, 0, -3, 3, 1, -1, 3, 2, 0, 6, 0, 5, 2, 0, -3, 6, 0, 1, 6, 0],
    places: [
        { id: '', k: 'home', v: 6, w: 3 }, { id: '', k: 'home', v: 9, w: 1 },
        { id: 'a', k: 'shop', v: 7, w: 4 }, { id: 'b', k: 'work', v: 8, w: 4 }, { id: 'c', k: 'food', v: 7, w: 2 },
    ],
};
const N = prepNet(net);
const DAY = dayOf(Date.UTC(2026, 11, 8, 12)); // a Tuesday

describe('the network', () => {
    it('unpacks', () => {
        expect([...N.x]).toEqual(points.map((p) => p[0]));
        expect([...N.z]).toEqual(points.map((p) => p[1]));
    });
    it('goes over at the zebra crossing', () => {
        expect(new Router(N).route(6, 7)).toEqual([6, 0, 1, 4, 5, 7]);
        expect(new Router(N).route(7, 6)).toEqual([7, 5, 4, 1, 0, 6]);
    });
    it('looks a little at a time, with the same answer', () => {
        const r = new Router(N);
        r.begin(6, 7);
        let got = r.go(1), n = 1;
        while (got === false) { got = r.go(1); n++; }
        expect(got).toEqual([6, 0, 1, 4, 5, 7]);
        expect(n).toBeGreaterThan(3);
    });
});

describe('plans', () => {
    const make = peopleMaker(N, 10), people = Array.from({ length: 800 }, (_, i) => make(i)!);
    const day = (d: number) => { const of = walksMaker(N, d); return people.flatMap(of).sort(byStart); };
    const within = (w: Walk[], d: number, from: number, to: number) => w.filter((x) => x.start >= at(d, from) && x.start < at(d, to)).length;

    it('are the same every time', () => {
        expect(peopleMaker(N, 10)(5)).toEqual(people[5]);
        expect(day(DAY).map((w) => w.id + w.start)).toEqual(day(DAY).map((w) => w.id + w.start));
    });
    it('take everybody from where they are, one walk after the other, and home', () => {
        for (const p of people.slice(0, 200)) {
            let v = p.home.v, t = 0;
            for (const w of walksMaker(N, DAY)(p)) {
                expect(w.from).toBe(v);
                expect(w.start).toBeGreaterThan(t);
                v = w.to; t = w.start;
            }
            expect(v).toBe(p.home.v);
        }
    });
    it('have a rush hour, lunch, a quiet evening and an empty night; calmer weekends', () => {
        const w = day(DAY), sat = day(DAY + 4);
        expect(weekend(DAY)).toBe(false);
        expect(weekend(DAY + 4)).toBe(true);
        expect(within(w, DAY, 7, 9)).toBeGreaterThan(3 * within(w, DAY, 19, 21));
        expect(within(w, DAY, 2, 5)).toBe(0);
        expect(within(w, DAY, 11.5, 12.5)).toBeGreaterThan(50);
        expect(within(sat, DAY + 4, 5, 9)).toBe(0);
        expect(sat.length).toBeLessThan(w.length * 0.6);
    });
});

describe('a walk', () => {
    const r = new Router(N), path = layPath(N, r, r.route(6, 7)!, 0.3), o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    it('goes from door to door without a jump, keeping to the right', () => {
        pathAt(path, 0, o);
        expect([o.x, o.z]).toEqual([0, 4]);
        pathAt(path, path.len, o);
        expect([o.x, o.z]).toEqual([200, -14]);
        pathAt(path, 50, o); // eastwards: the right is south
        expect(o.z).toBeCloseTo(0.3, 5);
        expect(o.yaw).toBeCloseTo(-Math.PI / 2, 2);
        let lx = 0, lz = 4;
        for (let s = 0; s <= path.len; s += 0.1) {
            pathAt(path, s, o);
            expect(Math.hypot(o.x - lx, o.z - lz)).toBeLessThan(0.11);
            lx = o.x; lz = o.z;
        }
    });
    it('knows where it is in the road', () => {
        expect(path.cross).toHaveLength(1);
        expect(path.cross[0].to - path.cross[0].from).toBeCloseTo(10, 0);
        expect(path.cross[0].x).toBeCloseTo(100, 0);
    });
    it('waits for a car that is coming, not for one that has passed or stands further off', () => {
        const car = (x: number, v: number, hx = 1) => [{ x, z: -5, hx, hz: 0, v }];
        expect(roadClear(100, -5, car(80, 10), 1)).toBe(false);
        expect(roadClear(100, -5, car(80, 10, -1), 1)).toBe(true);
        expect(roadClear(100, -5, car(50, 10), 1)).toBe(true);
        expect(roadClear(100, -5, car(90, 0), 1)).toBe(true);
        expect(roadClear(100, -5, car(98, 0), 1)).toBe(false);
        expect(roadClear(100, -5, [], 0)).toBe(true);
    });
});

it('under ?time= lives through the same minutes over and over', () => {
    expect(folkTime(1000, 5 * LOOP + 7, true)).toBe(1007);
    expect(folkTime(1000, 5 * LOOP + 7, false)).toBe(1000);
});
