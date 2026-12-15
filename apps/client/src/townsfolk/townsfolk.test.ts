import { describe, expect, it } from 'vitest';
import { at, dayOf, folkTime, LOOP, weekend } from './clock.ts';
import { prepNet, Router, type NetJson } from '@elmhood/walk';
import { byStart, peopleMaker, walksMaker, type Walk } from './plan.ts';
import { layPath, pathAt, roadClear, type Spot } from '@elmhood/walk';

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
        expect(within(w, DAY, 7, 9)).toBeGreaterThan(2 * within(w, DAY, 19, 21));
        expect(within(w, DAY, 2, 5)).toBe(0);
        expect(within(w, DAY, 11.5, 12.5)).toBeGreaterThan(50);
        expect(within(sat, DAY + 4, 4, 6)).toBe(0);
        expect(within(sat, DAY + 4, 6, 9)).toBeLessThan(within(w, DAY, 6, 9) * 0.2);
        expect(sat.length).toBeLessThan(w.length * 0.7);
    });
});

describe('a longer street', () => {
    // a street of 1.2 km with a house each 50 m; a school, a preschool, a shop and workplaces on the way
    const n = 25, xs = [...Array.from({ length: n }, (_, i) => [i * 50, 0]), ...Array.from({ length: n }, (_, i) => [i * 50, 8])];
    const e: number[] = [];
    let last = 0;
    for (let i = 0; i < n; i++) {
        if (i) { e.push(i - 1 - last, 1, 0); last = i - 1; }
        e.push(i - last, n, 0); last = i;
    }
    const of = (k: 'home' | 'work' | 'shop' | 'school' | 'preschool', i: number, hours?: string) => ({ id: k, k, v: n + i, w: 2, hours });
    const L = prepNet({
        v: xs.flatMap(([x, z], i) => [(x - (xs[i - 1]?.[0] ?? 0)) * 100, (z - (xs[i - 1]?.[1] ?? 0)) * 100]), lift: xs.map(() => 0), y: [], kinds: [[100, 0, 0]], e,
        places: [...Array.from({ length: 20 }, (_, i) => of('home', i)), of('school', 22), of('preschool', 21), of('shop', 23, 'Mo-Fr 10:00-18:00'), of('work', 24)],
    });
    const make = peopleMaker(L, 10), people = Array.from({ length: 1500 }, (_, i) => make(i)!), plans = (d: number) => people.flatMap(walksMaker(L, d));
    const hour = (t: number, d: number) => (t - at(d, 0)) / 3600_000;

    it('has children walking to school before eight, and not on a Saturday', () => {
        const school = L.places.find((p) => p.k === 'school')!.v, to = plans(DAY).filter((w) => w.to === school);
        expect(to.length).toBeGreaterThan(100);
        for (const w of to) {
            expect(w.p.role).toBe('child');
            expect(hour(w.start, DAY)).toBeGreaterThanOrEqual(7);
            expect(hour(w.start, DAY) + w.span / w.speed / 3600).toBeLessThan(8.1);
        }
        expect(plans(DAY + 4).filter((w) => w.to === school)).toEqual([]);
    });
    it('has nobody in the shop when it is shut', () => {
        const shop = L.places.find((p) => p.k === 'shop')!.v, to = plans(DAY).filter((w) => w.to === shop);
        expect(to.length).toBeGreaterThan(100);
        for (const w of to) {
            const there = hour(w.start, DAY) + w.span / w.speed / 3600;
            expect(there).toBeGreaterThan(9.7);
            expect(there).toBeLessThan(18);
        }
        expect(plans(DAY + 4).filter((w) => w.to === shop)).toEqual([]);
    });
    it('has dogs walked on rounds from home and back, and children taken to preschool', () => {
        const all = plans(DAY), dogs = all.filter((w) => w.along === 'dog');
        expect(dogs.length).toBeGreaterThan(100);
        for (const w of dogs) {
            expect([w.from, w.to]).toEqual([w.p.home.v, w.p.home.v]);
            expect(w.via!.length).toBeGreaterThan(0);
            expect(w.p.dog).toBe(true);
        }
        const r = new Router(L);
        expect(r.route(dogs[0].from, dogs[0].via![0])).not.toBeNull();
        const pre = L.places.find((p) => p.k === 'preschool')!.v;
        for (const w of all.filter((x) => x.along === 'child')) expect([w.to === pre, w.from === pre]).toContain(true);
    });
    it('gives everybody time to get there before the next walk', () => {
        for (const p of people) {
            const w = walksMaker(L, DAY)(p);
            for (let i = 1; i < w.length; i++) expect(w[i].start).toBeGreaterThanOrEqual(w[i - 1].start + (w[i - 1].span / w[i - 1].speed) * 1000);
        }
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
