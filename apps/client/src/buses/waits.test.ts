// Buses at closed level crossings: never on the track while a train may come, nor caught on it, no jumps,
// nobody in anybody else, and back on time after.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AFTER, BARRIER_DOWN, CLEAR_FULL, WARN_FULL, type BusTimetable, type Closing, type CrossingFile } from '@elmhood/protocol';
import { DOOR, LENGTH, passes, prepare, runsAt, schedOf, seenAt, serviceBase, type Live, type Prepared } from './plan.ts';
import { BusWaits, linesOn } from './waits.ts';

const town = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), '../../town', f), 'utf8')) as unknown;
const { crossings } = town('crossings.json') as CrossingFile;
const TOWNS = [['skanevagen', 'buses.json'], ['virdavagen', 'areas/liatorp/buses.json']] as const;

/** A train over crossing `id`, whose light comes on at `warn` and which is gone `on` ms after it came. */
const train = (id: string, warn: number, on = 20000): Closing => {
    const down = warn + WARN_FULL, from = down + BARRIER_DOWN + CLEAR_FULL;
    return { id, warn, down, from, to: from + on, up: from + on + AFTER };
};

type Over = { p: Prepared; trip: number; date: string; base: number; s: number; tau: number; len: number; line: number };
/** Every trip over crossing `id`: where on its way the track is, and when its nose comes to the line. */
function over(id: string, file: string): Over[] {
    const p = prepare(town(file) as BusTimetable), c = crossings.find((x) => x.id === id)!, out: Over[] = [];
    p.tt.trips.forEach((t, trip) => {
        const sc = schedOf(p, trip), on = linesOn(sc, crossings).filter((x) => x.crossing === id);
        const date = p.tt.dates[p.tt.services[t.svc]![0]!]!;
        for (const at of on) out.push({ p, trip, date, base: serviceBase(date), s: passes(sc.line, c.x, c.z, 8).find((q) => q.s > at.s)!.s, tau: at.tau, len: p.tt.routes[t.r]!.town ? LENGTH.town : LENGTH.regional, line: c.line });
    });
    return out;
}
const live = (list: Closing[], delay: [string, number][] = []): Live => ({ delay: new Map(delay), canceled: new Set(), waits: new BusWaits(crossings, () => list) });

describe('buses at closed level crossings', () => {
    it('cross at two places in all', () => {
        expect(over(...TOWNS[0]).length).toBeGreaterThan(40);
        expect(over(...TOWNS[1]).length).toBe(2);
    });

    it.each(TOWNS)('never stand or drive on the track of a closed one, and one on it when the light comes on gets off: %s', (id, file) => {
        // one trip of each way and line, the light at every second round its passing
        const all = over(id, file), ways = [...new Map(all.map((o) => [o.p.tt.trips[o.trip]!.sh, o])).values()];
        let waited = 0, wentOn = 0;
        // (looked at a hundred thousand times: told of once)
        const bad: string[] = [], ok = (right: boolean, what: () => string) => { if (!right) bad.push(what()); };
        for (const o of ways) for (let d = -75; d <= 25; d += 1) {
            const there = o.base + o.tau * 1000, c = train(id, there + d * 1000), l = live([c]), key = `${o.trip}|${o.date}`;
            let last: number | null = null, stood = false, r0 = 1;
            for (let t = Math.min(there, c.warn) - 20000; t < c.up + 20000; t += 500) {
                const me = seenAt(o.p, t, l).find((x) => x.run.key === key);
                if (!me) continue;
                const nose = me.s + DOOR, tail = nose - o.len;
                // the track and a little each side of it, from before the barriers are down until the train has gone
                if (t > c.down && t < c.to) ok(nose < o.s - o.line || tail > o.s + 4, () => `${key} ${d} s: on the track, ${(nose - o.s).toFixed(1)} at ${(t - c.warn) / 1000}`);
                if (last !== null) {
                    const was = last;
                    ok(me.s > was - 0.01, () => `${key} ${d} s: back from ${was} to ${me.s} at ${(t - c.warn) / 1000}`);
                    // no jump: it slows down and speeds up evenly, and drives no more than a quarter faster than its timetable
                    ok(Math.abs(me.run.rate - r0) < 0.15 && me.run.rate < 1.2501, () => `${key} ${d} s: ${me.run.rate} times as fast after ${r0} at ${(t - c.warn) / 1000}`);
                }
                r0 = me.run.rate;
                last = me.s;
                if (t > c.warn && t < c.up && me.pose.v < 0.01 && Math.abs(nose - (o.s - o.line - 1)) < 0.3) stood = true;
            }
            if (stood) waited++; else wentOn++;
        }
        expect(bad.slice(0, 10)).toEqual([]);
        expect(waited).toBeGreaterThan(40 * ways.length);
        expect(wentOn).toBeGreaterThan(20 * ways.length);
    });

    it('make up the time after, and are told by their delay no later than they were', () => {
        const o = over(...TOWNS[0])[0]!, there = o.base + o.tau * 1000, c = train('skanevagen', there - 8000), key = `${o.trip}|${o.date}`, l = live([c]);
        const at = (t: number) => runsAt(o.p, t, l).find((r) => r.key === key)!;
        const lag = (t: number) => (t - o.base) / 1000 - at(t).tau;
        expect(at(there - 10000).waits).toEqual([]);
        expect(lag(c.up - 1000)).toBeGreaterThan(40);
        expect(at(c.up - 1000).rate).toBe(0);
        expect(at(c.up + 60000).delay).toBe(0);
        const sc = schedOf(o.p, o.trip);
        if (o.base + sc.to * 1000 > c.up + 280000) expect(lag(c.up + 280000)).toBe(0);
        expect(lag(c.up + 100000)).toBeLessThan(lag(c.up + 20000));
    });

    it('stand behind one another', () => {
        const o = over(...TOWNS[0])[0]!, there = o.base + o.tau * 1000, c = train('skanevagen', there - 8000);
        // the same trip twice, the second a few seconds after
        const tt = { ...o.p.tt, trips: [...o.p.tt.trips, { ...o.p.tt.trips[o.trip]!, id: `${o.p.tt.trips[o.trip]!.id}x` }] } as BusTimetable;
        const p = prepare(tt), l = live([c]), keys = [`${o.trip}|${o.date}`, `${tt.trips.length - 1}|${o.date}`];
        let stood = 0;
        for (let t = there; t < c.up + 8000; t += 500) {
            const [a, b] = keys.map((k) => seenAt(p, t, l).find((x) => x.run.key === k)!);
            const gap = Math.abs(a!.s - b!.s);
            if (t > there + 25000) { expect(gap, `${(t - there) / 1000}`).toBeGreaterThan(o.len); stood++; }
        }
        expect(stood).toBeGreaterThan(20);
    });

    it('keep what they decided when a new delay comes', () => {
        const o = over(...TOWNS[0])[0]!, there = o.base + o.tau * 1000, key = `${o.trip}|${o.date}`;
        const c = train('skanevagen', there - 8000), list = [c], waits = new BusWaits(crossings, () => list);
        const l = (d: number): Live => ({ delay: new Map([[key, d]]), canceled: new Set(), waits });
        const s = (t: number, d: number) => seenAt(o.p, t, l(d)).find((x) => x.run.key === key)!;
        const stands = s(there + 15000, 0).s;
        expect(s(there + 16000, -20).s).toBeCloseTo(stands, 6);
        expect(s(there + 16000, 0).pose.v).toBe(0);
        // a second train: it stays until that one has gone
        list[0] = { ...c, up: c.up + 60000 };
        expect(s(c.up + 30000, 0).s).toBeCloseTo(stands, 6);
        expect(s(list[0].up + 15000, 0).s).toBeGreaterThan(stands + 30);
    });
});
