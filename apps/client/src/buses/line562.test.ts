// Line 562, Älmhult - Loshult - Hökön - Lönsboda: only Älmhult is in the kommun, so the line's file holds its way out
// past the border and no further, and nobody rides on after its last stop in town.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import { BEYOND } from '@elmhood/protocol';
import home from '../../../../town/buses.json';
import line from '../../../../town/bus-lines/562.json';
import { outside } from '../world/border.ts';
import { busSources } from './onMap.ts';
import { prepare, schedOf } from '@elmhood/buses';
import { endsInTown, nextCall, wayEnd } from './next.ts';
import { withLine } from './line.ts';

const L = line as unknown as BusTimetable, town = home as unknown as BusTimetable;

describe('line 562, out of the kommun', () => {
    it("is laid over Älmhult's own 562 trips, all of them; the others as they were", () => {
        const m = withLine(town, L), ids = new Set(L.trips.map((t) => t.id));
        expect(town.trips.filter((t) => town.routes[t.r]!.short === '562').map((t) => t.id).sort()).toEqual([...ids].sort());
        m.trips.forEach((t, i) => { if (!ids.has(t.id)) expect(t).toBe(town.trips[i]); });
        // it calls where the town's does, at the same times, and nowhere else
        const calls = (tt: BusTimetable, c: number[]) => c.flatMap((v, k) => (k % 4 === 0 && v >= 0 ? [`${tt.stops[v]!.id}@${c[k + 1]}`] : []));
        m.trips.forEach((t, i) => { if (ids.has(t.id)) expect(calls(m, t.c)).toEqual(calls(town, town.trips[i]!.c)); });
        expect(m.away).toEqual([]);
        expect(m.between).toEqual([]);
    });

    it('drives past the border until it is well out of the kommun, on the road all the way', () => {
        const p = prepare(L);
        expect(L.trips.length).toBeGreaterThan(20);
        L.trips.forEach((t, ti) => {
            const pts = L.shapes[t.sh]!.pts, n = pts.length, ends = [outside(pts[0]!, pts[1]!), outside(pts[n - 2]!, pts[n - 1]!)];
            const out = L.trips[ti]!.c[0]! >= 0;        // from Älmhult: its far end is the last
            expect(ends[out ? 0 : 1]).toBe(0);
            expect(ends[out ? 1 : 0]).toBeGreaterThan(BEYOND.roads - 40);
            expect(ends[out ? 1 : 0]).toBeLessThanOrEqual(BEYOND.roads);
            // the edge calls are near the ends, and time runs on
            const sc = schedOf(p, ti);
            for (let k = 1; k < sc.s.length; k++) { expect(sc.s[k]).toBeGreaterThan(sc.s[k - 1]!); expect(sc.arr[k]).toBeGreaterThanOrEqual(sc.dep[k - 1]!); }
        });
    });

    it("southbound nothing is ahead after its last stop in town, and what it leaves is the kommun; a town line's way ends in town", () => {
        const p = prepare(withLine(town, L)), mine = new Set(L.trips.map((t) => t.id));
        let south = 0;
        p.tt.trips.forEach((t, ti) => {
            const [x, z] = wayEnd(p, ti);
            if (!mine.has(t.id)) { if (p.tt.routes[t.r]!.town) expect(outside(x, z), t.id).toBe(0); return; }
            const c = t.c, n = c.length / 4;
            if (c[c.length - 4]! >= 0) { expect(endsInTown(p, ti)).toBe(true); return; }
            south++;
            expect(nextCall(p, ti, c[4 * (n - 2) + 3]!, false)).toBe(-1);
            expect(endsInTown(p, ti)).toBe(false);
            expect(outside(x, z)).toBeGreaterThan(0);
        });
        expect(south).toBeGreaterThan(10);
    });

    it('is on the town map all its way', () => {
        const box = busSources().find((s) => s.key === 'line:562')!;
        for (const { pts } of L.shapes) for (let i = 0; i < pts.length; i += 2) {
            expect(pts[i]! > box.minX && pts[i]! < box.maxX && pts[i + 1]! > box.minZ && pts[i + 1]! < box.maxZ).toBe(true);
        }
    });
});
