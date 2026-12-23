// A bus behind the cars at a closed level crossing: the server settles where, and every page has it there.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AFTER, BARRIER_DOWN, CLEAR_FULL, WARN_FULL, type BusTimetable, type Closing, type CrossingFile, type QueueRoom } from '@elmhood/protocol';
import { BusWaits, DOOR, askedAt, linesOn, pointAt, prepare, runsAt, schedOf, seenAt, serviceBase, settleRoom, type Live, type Point, type Prepared } from '@elmhood/buses';
import { roomSummary } from '../../../../packages/buses/src/check.ts';
import { ROOM_FIXTURE } from '../../../../packages/buses/src/check.fixture.ts';

const town = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), '../../town', f), 'utf8')) as unknown;
const { crossings } = town('crossings.json') as CrossingFile, tt = town('buses.json') as BusTimetable;
const train = (warn: number): Closing => { const down = warn + WARN_FULL, from = down + BARRIER_DOWN + CLEAR_FULL; return { id: 'skanevagen', warn, down, from, to: from + 20000, up: from + 20000 + AFTER }; };

/** Whoever works the buses out: the server, or a page that knows `rooms`. */
class Who {
    rooms: readonly QueueRoom[] = [];
    readonly p: Prepared = prepare(tt);
    readonly live: Live;
    constructor(list: Closing[]) { this.live = { delay: new Map(), canceled: new Set(), waits: new BusWaits(crossings, () => list, () => this.rooms) }; }
    at(key: string, t: number) { return seenAt(this.p, t, this.live).find((b) => b.run.key === key); }
}
const first = prepare(tt);
const trips = tt.trips.flatMap((t, trip) => linesOn(schedOf(first, trip), crossings).filter((l) => l.crossing === 'skanevagen').map((line) => ({ trip, line, date: tt.dates[tt.services[t.svc]![0]!]! })));
const ways = [...new Map(trips.map((o) => [tt.trips[o.trip]!.sh, o])).values()];

/** One trip that comes to the crossing `ahead` ms after the light, with `n` cars at the line. `hears`: how long after the server each page does (ms). */
function play({ trip, line, date }: (typeof trips)[number], ahead: number, n: number, hears: number[]) {
    const there = serviceBase(date) + line.tau * 1000, c = train(there - ahead), list = [c], key = `${trip}|${date}`, sc = schedOf(first, trip), at: Point = { x: 0, z: 0, dx: 0, dz: 0 };
    const cars = Array.from({ length: n }, (_, i) => { pointAt(sc.line, line.s + DOOR - 2.3 - i * 6.6, at); return { x: at.x, z: at.z, dx: at.dx, dz: at.dz, len: 4.6, v: 0 }; });
    const server = new Who(list), pages = hears.map(() => new Who(list)), places: { t: number; server: number; pages: number[]; v: number }[] = [];
    let told = Infinity;
    for (let t = c.warn - 2000; t < c.up + 90000; t += 100) {
        const s = server.at(key, t);
        if ((t - c.warn) % 500 === 0 && askedAt(server.p, server.live.waits!, t).length) {
            const more = settleRoom(server.p, server.live.waits!, t, cars);
            if (more.length) { server.rooms = more; told = t; }
        }
        pages.forEach((p, i) => { if (t >= told + hears[i]!) p.rooms = server.rooms; });
        const seen = pages.map((p) => p.at(key, t)?.s ?? NaN);
        if (s) places.push({ t, server: s.s, pages: seen, v: s.pose.v });
    }
    return { places, server, c, key, line, told, list };
}

describe('a bus behind the cars at a closed level crossing', () => {
    it('is where the Velt server has it', () => {
        const got = roomSummary();
        expect(got.length).toBe(ROOM_FIXTURE.length);
        expect(Math.max(...got.map((v, i) => Math.abs(v - ROOM_FIXTURE[i]!)))).toBeLessThan(1e-4);
    });

    it('stands behind them, not in them, and never jumps or goes back on a page that hears of it 300 ms or a second late', () => {
        const bad: string[] = [];
        let stood = 0;
        for (const o of ways) for (const ahead of [12000, 20000, 31000, 44000]) for (const n of [1, 3, 6]) {
            const r = play(o, ahead, n, [300, 1000]), what = `${r.key}, ${ahead / 1000} s, ${n} cars`;
            expect(r.told, what).toBeLessThan(r.c.up);
            const still = r.places.find((q) => q.v < 0.01 && q.t > r.told && q.t < r.c.up);
            // its nose 2 m behind the last (or nearer, when it was too close to stop there)
            if (still) { stood++; const nose = still.server + DOOR, last = o.line.s + DOOR - (n - 1) * 6.6 - 4.6; if (ahead > 12000 && nose > last - 1.5) bad.push(`${what}: ${(nose - last).toFixed(1)} m into the last`); }
            for (let i = 1; i < r.places.length; i++) {
                const a = r.places[i - 1]!, b = r.places[i]!;
                for (const [k, x] of [b.server, ...b.pages].entries()) {
                    const was = [a.server, ...a.pages][k]!;
                    if (x < was - 0.01 || x - was > 2.2) bad.push(`${what}: ${['the server', '300 ms', '1 s'][k]} from ${was.toFixed(1)} to ${x.toFixed(1)} at ${(b.t - r.c.warn) / 1000}`);
                }
                if (b.t > r.told + 1000 && b.pages.some((x) => Math.abs(x - b.server) > 0.01)) bad.push(`${what}: a page has it elsewhere at ${(b.t - r.c.warn) / 1000}`);
            }
        }
        expect(bad.slice(0, 8)).toEqual([]);
        expect(stood).toBeGreaterThan(ways.length * 8);
    });

    it('is there for whoever comes while it stands', () => {
        const o = ways[0]!, r = play(o, 25000, 4, []), t0 = r.c.up - 5000, late = new Who(r.list);
        late.rooms = r.server.rooms;
        for (const q of r.places) if (q.t >= t0) expect(Math.abs(late.at(r.key, q.t)!.s - q.server)).toBeLessThan(0.01);
    });

    it('makes up the time, and neither the next closing nor another run has anything of it', () => {
        const after = (q: (typeof trips)[number]) => trips.find((n) => tt.services[tt.trips[n.trip]!.svc]!.includes(tt.dates.indexOf(q.date)) && n.line.tau > q.line.tau + 600);
        // (one with seven minutes left to drive, and another after it that day)
        const o = trips.find((q) => schedOf(first, q.trip).to - q.line.tau > 420 && after(q))!, r = play(o, 25000, 5, []), run = (t: number) => runsAt(r.server.p, t, r.server.live).find((q) => q.key === r.key);
        const lag = (t: number) => (t - run(t)!.base) / 1000 - run(t)!.tau;
        expect(lag(r.c.up)).toBeGreaterThan(20);
        expect(lag(r.c.up + 400_000)).toBeLessThan(0.1);
        // every other trip over it: its own waits, with no cars before it but its own
        const plain = new Who(r.list), t = r.c.up + 20000;
        const others = (w: Who) => seenAt(w.p, t, w.live).filter((b) => b.run.key !== r.key).map((b) => [b.run.key, b.s]);
        expect(others(r.server)).toEqual(others(plain));
        // the light again for a later bus
        const next = after(o)!, there = serviceBase(o.date) + next.line.tau * 1000;
        r.list.push(train(there - 20000));
        const w = runsAt(r.server.p, there + 5000, r.server.live).find((q) => q.key === `${next.trip}|${o.date}`)!.waits[0]!;
        expect([w.cars, w.at.s, w.up]).toEqual([-1, next.line.s, w.opens]);
    });
});
