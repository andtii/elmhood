import { describe, expect, it } from 'vitest';
import type { TownEvent } from '@elmhood/protocol';
import { SCREEN_FOOT, toWorld } from '../events/place.ts';
import { fairWeather, weatherOverride, type Weather } from '../sky/weather.ts';
import { BEFORE, drawing, gathersAt, look, venueAt } from './gather.ts';
import { lookOf, LOOKS } from './looks.ts';
import { chance, dressed, hurry, staysIn, umbrella, wearAt } from './mood.ts';
import { prepNet, Router } from '@elmhood/walk';
import { guests, peopleMaker, walksMaker, type Walk } from './plan.ts';
import { wayAt } from './town.ts';
import { layPath, pathAt } from '@elmhood/walk';

const fair = fairWeather(5), rain: Weather = { ...fair, ...weatherOverride('rain') }, snow: Weather = { ...fair, ...weatherOverride('snow') };
// a street of homes, 40 m apart, with a library at its end
const n = 20, points = [...Array.from({ length: n }, (_, i) => [i * 40, 0]), ...Array.from({ length: n }, (_, i) => [i * 40, 6])];
const e: number[] = [];
let last = 0;
for (let i = 0; i < n; i++) { if (i) { e.push(i - 1 - last, 1, 0); last = i - 1; } e.push(i - last, n, 0); last = i; }
const net = prepNet({
    v: points.flatMap(([x, z], i) => [(x - (points[i - 1]?.[0] ?? 0)) * 100, (z - (points[i - 1]?.[1] ?? 0)) * 100]), lift: points.map(() => 0), y: [], kinds: [[100, 0, 0]], e,
    places: [...Array.from({ length: n - 1 }, (_, i) => ({ id: '', k: 'home' as const, v: n + i, w: 2 })), { id: 'l', k: 'shop', v: 2 * n - 1, w: 2, n: 'Älmhults Bibliotek' }, { id: 'w', k: 'work', v: n + 10, w: 2 }],
});
const make = peopleMaker(net, LOOKS), people = Array.from({ length: 1000 }, (_, i) => make(i)!), all = people.flatMap(walksMaker(net, 20796));
const share = (l: Walk[], a: Weather) => l.filter((w) => staysIn(w, a)).length / l.length;

describe('the weather', () => {
    it('keeps people in when it rains or snows, least those who must go', () => {
        const must = all.filter((w) => w.must), free = all.filter((w) => !w.must);
        expect(must.length).toBeGreaterThan(100);
        expect(share(all, fair)).toBe(0);
        expect(share(free, rain)).toBeGreaterThan(0.3);
        expect(share(must, rain)).toBeLessThan(share(free, rain) * 0.7);
        expect(share(free, snow)).toBeGreaterThan(0.1);
        for (const w of all.slice(0, 50)) expect(staysIn(w, rain)).toBe(staysIn({ ...w }, rain));
    });
    it('makes them hurry, but not on a bicycle', () => {
        expect(hurry({}, fair)).toBe(1);
        expect(hurry({}, rain)).toBeGreaterThan(1.1);
        expect(hurry({ bike: true }, snow)).toBe(1);
    });
    it('brings umbrellas out in the rain', () => {
        const up = (r: number, s: number) => all.filter((w) => umbrella(w.p.id, w, r, s)).length;
        expect(up(0, 0)).toBe(0);
        expect(up(0.7, 0)).toBeGreaterThan(all.length * 0.3);
        expect(up(0, 0.7)).toBeLessThan(up(0.7, 0) / 2);
        expect(all.some((w) => (w.bike || w.along === 'pram') && umbrella(w.p.id, w, 1, 0))).toBe(false);
    });
    it('decides what they wear', () => {
        expect([wearAt(-5), wearAt(10), wearAt(22)]).toEqual(['cold', 'mild', 'warm']);
        for (let i = 0; i < LOOKS; i++) {
            const c = dressed(lookOf(i), 'cold', `${i}`), w = dressed(lookOf(i), 'warm', `${i}`);
            expect(c.bottom).toBe('trousers');
            expect(['none', 'beanie']).toContain(c.hat);
            expect(w.hat).not.toBe('beanie');
            expect(w.accessories).not.toContain('scarf');
            expect(w.skin).toBe(lookOf(i).skin);
        }
    });
});

describe('stopping on the way', () => {
    it('stands still for the pause, then goes on', () => {
        const w = { ...all[0], start: 0, speed: 1, hurry: 1 }, k = { w, pause: { s: 10, ms: 5000, yaw: 0 } };
        expect([wayAt(k, 9000), wayAt(k, 10_000), wayAt(k, 14_000), wayAt(k, 15_000), wayAt(k, 17_000)]).toEqual([9, 10, 10, 10, 12]);
        expect(wayAt(k, 9000, 2000)).toBe(7);
    });
    it('some look at the billboard, from in front of it', () => {
        // a line past the front of the screen
        const a = toWorld(-25, -8), b = toWorld(25, -8), P = { n: 2, x: Float64Array.from([a[0], b[0]]), z: Float64Array.from([a[1], b[1]]), lift: new Float32Array(2), y: new Float32Array(2).fill(NaN) };
        const path = layPath(P, { crossing: () => false }, [0, 1], 0), o = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
        const stops = Array.from({ length: 200 }, (_, i) => look(`p${i}`, path)).filter((s) => s !== null);
        expect(stops.length).toBeGreaterThan(40);
        expect(stops.length).toBeLessThan(120);
        for (const s of stops) {
            pathAt(path, s.s, o);
            expect(Math.hypot(o.x - SCREEN_FOOT[0], o.z - SCREEN_FOOT[1])).toBeLessThan(12);
            expect(s.ms).toBeLessThan(15_000);
            // facing it
            const d = Math.hypot(SCREEN_FOOT[0] - o.x, SCREEN_FOOT[1] - o.z);
            expect((-Math.sin(s.yaw) * (SCREEN_FOOT[0] - o.x) - Math.cos(s.yaw) * (SCREEN_FOOT[1] - o.z)) / d).toBeGreaterThan(0.99);
        }
        expect(look('p1', layPath(net, new Router(net), [n, 0, 1, 2], 0))).toBe(null);
    });
});

describe('an event that is on', () => {
    const T = Date.UTC(2026, 10, 5, 17), HOUR = 3_600_000;
    const ev = (o: Partial<TownEvent> = {}): TownEvent => ({ id: 'a', title: 'Språkcafé', start: T, end: T + HOUR, allDay: false, place: 'Älmhults bibliotek', address: '', categories: ['Samtal'], description: '', url: '', image: '', ...o });
    it('draws people from a while before until a while after, if it has hours', () => {
        expect(drawing(ev(), T + 1000)).toBe(true);
        expect(drawing(ev(), T - BEFORE - 1)).toBe(false);
        expect(drawing(ev(), T + 2 * HOUR)).toBe(false);
        expect(drawing(ev({ allDay: true }), T)).toBe(false);
        expect(drawing(ev({ end: T }), T)).toBe(false);
    });
    it('is never a celebration', () => {
        expect(drawing(ev({ title: 'Julmarknad' }), T)).toBe(false);
        expect(drawing(ev({ categories: ['Jul och högtider'] }), T)).toBe(false);
        expect(drawing(ev({ title: 'Midsommarfirande' }), T)).toBe(false);
    });
    it('is found by the name of its venue', () => {
        expect(venueAt(net, 'Älmhults bibliotek')).toEqual({ v: n - 1, door: 2 * n - 1 });
        expect(venueAt(net, 'Någon annanstans')).toBe(null);
        expect(venueAt(net, '')).toBe(null);
    });
    it('has guests who come from home, stay until it is over, and go home', () => {
        const g = guests(net, make, 'a:1', n - 1, T, T + HOUR);
        expect(g.length).toBeGreaterThan(4);
        expect(g).toEqual(guests(net, make, 'a:1', n - 1, T, T + HOUR));
        // one shape among every walk there is, theirs and the day's (plan.ts `walk`)
        expect(new Set([...all, ...g].map((w) => Object.keys(w).join())).size).toBe(1);
        for (const w of g) {
            expect([w.from, w.to]).toEqual([w.p.home.v, w.p.home.v]);
            expect(w.start).toBeLessThan(T + 4 * 60_000);
            expect(w.until).toBeGreaterThanOrEqual(T + HOUR);
        }
    });
});

it('chance is even, and the same for the same key', () => {
    const l = Array.from({ length: 1000 }, (_, i) => chance(`k${i}`));
    expect(l.filter((v) => v < 0.5).length).toBeGreaterThan(430);
    expect(l.filter((v) => v < 0.5).length).toBeLessThan(570);
    expect(chance('k1')).toBe(l[1]);
});

describe('who gathers at the calendar\'s events', () => {
    it('only Älmhult\'s people, and only for real events: a town of the region has its own ishall', () => {
        expect(gathersAt('', 'live')).toBe(true);
        expect(gathersAt('osby', 'live')).toBe(false);
        expect(gathersAt('dio', 'live')).toBe(false);
        expect(gathersAt('', 'sample')).toBe(false);
    });
});
