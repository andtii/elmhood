// The server's cars keep clear of the buses where the pages draw them: the same plan (packages/buses), its places on
// each bus held against the page's own frame of it; and the same numbers as the Velt server gets (server/tests/busroad.test.velt).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BusTimetable, Closing, CrossingFile } from '@elmhood/protocol';
import { BusPlaces, BusWaits, LENGTH, placeBus, prepare, schedOf, seenAt, serviceBase, type Live, type Place } from '@elmhood/buses';
import { backSummary, busSummary, laidOff } from '../../../../packages/buses/src/check.ts';
import { BACK_FIXTURE, BUS_FIXTURE } from '../../../../packages/buses/src/check.fixture.ts';

const town = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), '../../town', f), 'utf8')) as unknown;

describe('the buses as the cars see them', () => {
    it('are where the server has them', () => {
        const got = busSummary();
        expect(got.length).toBe(BUS_FIXTURE.length);
        expect(Math.max(...got.map((v, i) => Math.abs(v - BUS_FIXTURE[i]!)))).toBeLessThan(1e-4);
    });

    it('are where they were when the lines and the towns are laid together', () => {
        const [worst, n, whole, over] = laidOff();
        expect(worst).toBeLessThan(1e-6);
        expect(n).toBeGreaterThan(300);
        expect([whole, over]).toEqual([4, 3]);
    });

    it('so are one that backs into a street, and where the cars behind it keep back to meanwhile', () => {
        const got = backSummary();
        expect(got.length).toBe(BACK_FIXTURE.length);
        expect(Math.max(...got.map((v, i) => Math.abs(v - BACK_FIXTURE[i]!)))).toBeLessThan(1e-4);
        // three places each time from near the fold until it is well in, and its nose never behind its tail
        const ids = got.filter((v) => v < -1000 && Number.isInteger(v));
        expect(new Set(ids).size).toBe(3);
    });

    it('lie along the bus as it is drawn: on time, late, and held at a crossing', () => {
        const p = prepare(town('buses.json') as BusTimetable), { crossings } = town('crossings.json') as CrossingFile, date = '20270113', t0 = serviceBase(date) + 7.5 * 3600000;
        // the crossings closed 70 s of every four minutes, and every other bus late
        const closed: Closing[] = crossings.flatMap((c, i) => Array.from({ length: 16 }, (_, k) => { const warn = t0 + (k * 240 - i * 50) * 1000; return { id: c.id, warn, down: warn + 10000, from: warn + 30000, to: warn + 60000, up: warn + 70000 }; }));
        const live: Live = { delay: new Map(), canceled: new Set(), waits: new BusWaits(crossings, () => closed) };
        p.tt.trips.forEach((_, i) => { if (i % 2) live.delay.set(`${i}|${date}`, (i * 37) % 300); });
        const places = new BusPlaces(), at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };
        let worst = 0, jumps = 0, late = 0, held = 0, n = 0;
        for (let t = t0; t < t0 + 40 * 60000; t += 1000 / 15 * 7) {
            const spots = places.at(p, Math.floor(t), live);
            for (const b of seenAt(p, Math.floor(t), live)) {
                const trip = p.tt.trips[b.run.trip]!, len = p.tt.routes[trip.r]!.town ? LENGTH.town : LENGTH.regional;
                const mine = spots.filter((s) => Math.floor((-1 - s.id) / 2) === b.run.trip);
                // (one that comes or goes within the half second is left out)
                if (mine.length !== 2) { const sc = schedOf(p, b.run.trip); expect(Math.min(b.run.tau - sc.from, sc.to - b.run.tau)).toBeLessThan(160); continue; }
                placeBus(p.lines[trip.sh]!, b.s, len, b.side, at);
                const mx = (mine[0]!.x + mine[1]!.x) / 2, mz = (mine[0]!.z + mine[1]!.z) / 2;
                const off = Math.hypot(mx - (at.ax + at.bx) / 2, mz - (at.az + at.bz) / 2);
                if (off > 0.35) jumps++; else worst = Math.max(worst, off);
                // the first is at its nose
                const l = Math.hypot(at.ax - at.bx, at.az - at.bz) || 1, ahead = ((mine[0]!.x - mx) * (at.ax - at.bx) + (mine[0]!.z - mz) * (at.az - at.bz)) / l;
                expect(ahead).toBeGreaterThan(len / 2 - 2.35 - 0.3);
                n++;
                if (b.run.delay > 0) late++;
                if (b.run.waits.some((w) => w.held && t > w.warn && t < w.up) && b.pose.v < 0.1) held++;
            }
        }
        expect(n).toBeGreaterThan(5000);
        expect(late).toBeGreaterThan(1000);
        expect(held).toBeGreaterThan(20);
        // worked out twice a second and evenly between: in a bend it cuts it by at most this much. Farther off only where the
        // plan itself moves a bus at once in a queue at a stop, which the page glides over too (Buses.tsx)
        expect(worst).toBeLessThan(0.35);
        expect(jumps).toBeLessThan(n / 1000);
    });
});
