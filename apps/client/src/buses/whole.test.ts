// The server has every bus in the kommun in one timetable (packages/buses lay.ts wholeTimetable), a page the town's it is at with the lines
// laid over it (line.ts): on the committed files each bus is at the same place in both, or the cars keep clear of one that isn't there.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BusTimetable, Closing, CrossingFile } from '@elmhood/protocol';
import { BusWaits, lengthOf, placeBus, prepare, seenAt, serviceBase, wholeTimetable, type Live, type Place, type Prepared } from '@elmhood/buses';
import { areaKey } from '../world/stream/towns.ts';
import { LINE_TOWNS, withLine } from './line.ts';

const TOWN = resolve(process.cwd(), '../../town'), read = <T>(f: string) => JSON.parse(readFileSync(resolve(TOWN, f), 'utf8')) as T;
type Box = { name: string; minX: number; maxX: number; minZ: number; maxZ: number };
const lines = new Map(readdirSync(resolve(TOWN, 'bus-lines')).map((f) => [f.replace('.json', ''), read<BusTimetable>(`bus-lines/${f}`)]));
const towns = read<{ towns: Box[] }>('region.json').towns.flatMap((t) => {
    const key = t.name === 'Älmhult' ? '' : areaKey(t.name), f = key ? `areas/${key}/buses.json` : 'buses.json';
    return existsSync(resolve(TOWN, f)) ? [{ ...t, key, tt: read<BusTimetable>(f) }] : [];
});
const { crossings } = read<CrossingFile>('crossings.json'), DATE = '20270113', from = serviceBase(DATE);
const whole = prepare(wholeTimetable([...lines.values()], towns.map((t) => t.tt))!);

/** Every crossing closed 70 s of every ten minutes, each in its turn. */
const closings = (t: number): Closing[] => crossings.flatMap((c, k) => [0, 1].map((back) => {
    const warn = from + (Math.floor(((t - from) / 1000 + k * 100) / 600) - back) * 600000 - k * 100000;
    return { id: c.id, warn, down: warn + 10000, from: warn + 25000, to: warn + 60000, up: warn + 70000 };
}));
/** Every third bus late, by its trip. */
const live = (p: Prepared): Live => ({ delay: new Map(p.tt.trips.flatMap((t, i) => (Number(t.id) % 3 ? [] : [[`${i}|${DATE}`, 30 + (Number(t.id) % 240)] as const]))), canceled: new Set(), waits: new BusWaits(crossings, closings) });
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 };
const where = (p: Prepared, t: number, l: Live) => new Map(seenAt(p, t, l).map((b) => {
    const trip = p.tt.trips[b.run.trip]!;
    placeBus(p.lines[trip.sh]!, b.s, lengthOf(p.tt.routes[trip.r]!), b.side, at);
    return [trip.id, [(at.ax + at.bx) / 2, (at.az + at.bz) / 2]] as const;
}));

describe('the server’s buses are the pages’', () => {
    it('each trip is there once', () => {
        const ids = whole.tt.trips.map((t) => t.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const t of towns) for (const trip of t.tt.trips) expect(whole.tripById.has(trip.id)).toBe(true);
    });

    for (const town of towns) it(`in ${town.name}, on time, late and at closed crossings`, () => {
        let tt = town.tt;
        for (const [name, l] of lines) if (LINE_TOWNS[name]!.includes(town.key)) tt = withLine(tt, l);
        const page = prepare(tt), a = live(page), b = live(whole);
        let n = 0, off = 0;
        for (let t = from + 5 * 3600000; t < from + 24 * 3600000; t += 4000) {
            const there = where(whole, t, b);
            for (const [id, [x, z]] of where(page, t, a)) {
                if (x! < town.minX || x! > town.maxX || z! < town.minZ || z! > town.maxZ) continue;
                n++;
                const o = there.get(id);
                if (!o || Math.hypot(o[0]! - x!, o[1]! - z!) > 0.01) off++;
            }
        }
        expect(n).toBeGreaterThan(50);
        expect(off).toBe(0);
    });
});
