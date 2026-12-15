import { describe, expect, it } from 'vitest';
import { at, dayOf } from './clock.ts';
import { prepNet, type Place } from '@elmhood/walk';
import { BENCH_REACH, peopleMaker, seatBenches, walksMaker, type Walk } from './plan.ts';
import { sitsOut } from './mood.ts';
import { benchPlace, seated, SIT_MS, toward } from './bench.ts';
import { benchSeats } from '../seats/benches.ts';
import type { Weather } from '../sky/weather.ts';

const DAY = dayOf(Date.UTC(2026, 11, 8, 12)); // a Tuesday

// a street of 1.2 km with a house each 50 m and a shop; and the same with two benches by it
const n = 25, xs = [...Array.from({ length: n }, (_, i) => [i * 50, 0]), ...Array.from({ length: n }, (_, i) => [i * 50, 8])];
const e: number[] = [];
let last = 0;
for (let i = 0; i < n; i++) {
    if (i) { e.push(i - 1 - last, 1, 0); last = i - 1; }
    e.push(i - last, n, 0); last = i;
}
const of = (k: Place['k'], i: number): Place => ({ id: k, k, v: n + i, w: 2 });
const homes = [...Array.from({ length: 20 }, (_, i) => of('home', i)), of('shop', 23), of('work', 24)];
const benches: Place[] = [
    { id: 'n1', k: 'bench', v: n + 5, w: 1, s: [250, 9, 0] },
    { id: 'n2', k: 'bench', v: n + 12, w: 1, s: [600, 9, 0] },
];
const net = (places: Place[]) => prepNet({ v: xs.flatMap(([x, z], i) => [(x - (xs[i - 1]?.[0] ?? 0)) * 100, (z - (xs[i - 1]?.[1] ?? 0)) * 100]), lift: xs.map(() => 0), y: [], kinds: [[100, 0, 0]], e, places });
const With = net([...homes, ...benches]), Without = net(homes);
const key = (w: Walk) => `${w.id} ${w.start} ${w.to} ${w.via?.join() ?? ''}`;
const air = (airTemperature: number, rain = 0, snowfall = 0, wind = 3) => ({ airTemperature, rain, snowfall, wind }) as Weather;
const people = (N: ReturnType<typeof net>) => { const make = peopleMaker(N, 10); return Array.from({ length: 1500 }, (_, i) => make(i)!); };

describe('benches', () => {
    const all = people(With).flatMap(walksMaker(With, DAY)), sits = all.filter((w) => w.sit);
    const share = (a: Weather) => sits.filter((w) => sitsOut(w, a)).length / sits.length;

    it('are sat on by some of those at home, near home, for a while, and they go home after', () => {
        expect(sits.length).toBeGreaterThan(20);
        expect(sits.length).toBeLessThan(all.length * 0.08);
        for (const w of sits) {
            expect(w.p.role === 'home' || w.p.role === 'worker').toBe(true);
            expect(w.along).toBeUndefined();
            expect([w.from, w.to]).toEqual([w.p.home.v, w.p.home.v]);
            expect(w.via).toEqual([w.sit!.v]);
            expect(w.back).toBe(0);
            expect(Math.abs(With.x[w.sit!.v] - With.x[w.from])).toBeLessThanOrEqual(BENCH_REACH);
            const minutes = (w.until! - w.start) / 60_000;
            expect(minutes).toBeGreaterThan(6);
            expect(minutes).toBeLessThan(45);
            const h = (w.start - at(DAY, 0)) / 3600_000;
            expect(h).toBeGreaterThan(9);
            expect(h).toBeLessThan(19);
        }
    });
    it('leave the day of everybody who doesn\'t sit on one as it was', () => {
        const before = people(Without).flatMap(walksMaker(Without, DAY)), sitters = new Set(sits.map((w) => w.p.id));
        expect(all.filter((w) => !sitters.has(w.p.id)).map(key)).toEqual(before.filter((w) => !sitters.has(w.p.id)).map(key));
    });
    it('have three places, each one sitter at a time; whoever finds it full doesn\'t go', () => {
        const bench = benches[0], p = all[0].p;
        const walk = (i: number, start: number, until: number): Walk => ({ id: `w${i}`, p, from: 0, to: 0, start, until, back: 0, via: [bench.v], sit: bench, day: DAY, speed: 1, hurry: 1, span: 0, near: 0 });
        const plain: Walk = { ...walk(9, 1500, 0), sit: undefined, until: undefined };
        const got = seatBenches([walk(0, 0, 1000_000), walk(1, 100, 1000_000), plain, walk(2, 200, 1000_000), walk(3, 300, 1000_000), walk(4, 1000_000, 2000_000), walk(5, 1100_000, 2000_000)]);
        expect(got.map((w) => [w.id, w.seat])).toEqual([['w0', 0], ['w1', 1], ['w9', undefined], ['w2', 2], ['w5', 0]]);
    });
    it('are sat on in fair weather only, fewer the colder it is', () => {
        expect(share(air(18))).toBe(1);
        expect(share(air(18, 0.3))).toBe(0);
        expect(share(air(18, 0, 0.2))).toBe(0);
        expect(share(air(18, 0, 0, 12))).toBe(0);
        expect(share(air(-5))).toBe(0);
        expect(share(air(0))).toBeGreaterThan(0.05);
        expect(share(air(0))).toBeLessThan(0.4);
        expect(share(air(6))).toBeGreaterThan(share(air(0)));
    });
});

describe('a sitter', () => {
    it('sits on the places players sit on', () => {
        const bench = benches[1], seats = benchSeats([{ id: 'n2', kind: 'bench', p: [600, 9], a: 0.7 }], 600, 9, 5, () => 0);
        for (let i = 0; i < 3; i++) {
            const place = benchPlace({ ...bench, s: [600, 9, 0.7] }, i)!;
            expect(place.key).toBe(seats[i].key);
            expect(place.x).toBeCloseTo(seats[i].x, 6);
            expect(place.z).toBeCloseTo(seats[i].z, 6);
        }
        expect(benchPlace({ ...bench, s: undefined }, 0)).toBeNull();
    });
    it('sits down after coming up, and is up again before going', () => {
        expect(seated(0, 60_000)).toBe(0);
        expect(seated(SIT_MS / 2, 60_000)).toBeCloseTo(0.5, 5);
        expect(seated(SIT_MS, 60_000)).toBe(1);
        expect(seated(30_000, 60_000)).toBe(1);
        expect(seated(60_000 - SIT_MS / 2, 60_000)).toBeCloseTo(0.5, 5);
        expect(seated(60_000, 60_000)).toBe(0);
        expect(seated(400, 600)).toBeLessThan(0.5);
    });
    it('gives a player its place over the time it takes to sit down, and takes it back as slowly; at once only when first seen', () => {
        expect(toward(Number.NaN, 0, 0.016)).toBe(0);
        expect(toward(Number.NaN, 1, 0.016)).toBe(1);
        let g = 1;
        for (let i = 0; i < 10; i++) g = toward(g, 0, SIT_MS / 20 / 1000);
        expect(g).toBeCloseTo(0.5, 6);
        for (let i = 0; i < 30; i++) g = toward(g, 0, SIT_MS / 20 / 1000);
        expect(g).toBe(0);
        g = toward(g, 1, SIT_MS / 4 / 1000);
        expect(g).toBeCloseTo(0.25, 6);
    });
});

