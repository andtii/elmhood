// Line 562, Lönsboda - Hökön - Loshult - Älmhult: laid from Skånetrafiken's feed, over Lönsboda's cut trips by id and
// over Älmhult's (Kronoberg's copies of the same buses) by `also`, each town keeping its own id for its own live feed.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import home from '../../../../town/buses.json';
import lonsboda from '../../../../town/areas/lonsboda/buses.json';
import line from '../../../../town/bus-lines/562.json';
import { DWELL_OUT, MIN_DWELL, pointAt, prepare, schedOf } from './plan.ts';
import { endsInTown, nextCall } from './next.ts';
import { withLine } from './line.ts';

const L = line as unknown as BusTimetable;
const towns: Record<string, BusTimetable> = { '': home as unknown as BusTimetable, lonsboda: lonsboda as unknown as BusTimetable };

describe('line 562 between Älmhult and Lönsboda', () => {
    it("is laid from Skånetrafiken's feed; each trip names Kronoberg's copy of it in Älmhult", () => {
        expect(L.op).toBe('skane');
        const ids = new Set(towns['']!.trips.map((t) => t.id));
        for (const t of L.trips) expect(t.also?.length === 1 && ids.has(t.also[0]!), t.id).toBe(true);
        expect(new Set(L.trips.map((t) => t.also![0])).size).toBe(L.trips.length);
    });

    for (const [key, town] of Object.entries(towns)) it(`is laid over ${key || 'Älmhult'}'s own 562 trips, which keep their ids and operator; the others as they were`, () => {
        const m = withLine(town, L), ids = new Set(L.trips.flatMap((t) => [t.id, ...t.also!]));
        expect(m.op).toBe(town.op);
        let over = 0;
        m.trips.forEach((t, i) => {
            const own = town.trips[i]!;
            expect(t.id).toBe(own.id);
            if (!ids.has(t.id)) { expect(t).toBe(own); return; }
            over++;
            // the town's stops all there (Kronoberg's times may be Skånetrafiken's by half a minute)
            const calls = (tt: BusTimetable, c: number[]) => c.flatMap((v, k) => (k % 4 === 0 && v >= 0 ? [tt.stops[v]!.id] : []));
            const mine = calls(m, t.c);
            for (const c of calls(town, own.c)) expect(mine).toContain(c);
            expect(mine.length).toBeGreaterThan(calls(town, own.c).length);
        });
        expect(over).toBe(L.trips.length);
        for (const k of m.away) expect(town.stops.some((s) => s.id === m.stops[k]!.id)).toBe(false);
    });

    it('stops out there are on the way, each with its pole to the right of its bus', () => {
        const names = new Set(L.stops.map((s) => s.name));
        for (const n of ['Loshult Kyrkan', 'Loshult Svenstorp', 'Hökön Ållekulla vsk', 'Hökön Sågverket', 'Hökön Ljungbacken']) expect(names.has(n), n).toBe(true);
        const p = prepare(L), townIds = new Set(Object.values(towns).flatMap((t) => t.stops.map((s) => s.id)));
        const o = { x: 0, z: 0, dx: 0, dz: 0 };
        let n = 0;
        for (const t of L.trips) for (let k = 0; k < t.c.length; k += 4) {
            const st = L.stops[t.c[k]!];
            if (!st || townIds.has(st.id)) continue;
            pointAt(p.lines[t.sh]!, t.c[k + 3]!, o);
            const l = Math.hypot(o.dx, o.dz) || 1, right = ((st.x - o.x) * -o.dz + (st.z - o.z) * o.dx) / l;
            expect(right, st.name).toBeGreaterThan(2.5);
            expect(right, st.name).toBeLessThan(4);
            n++;
        }
        expect(n).toBeGreaterThan(100);
    });

    for (const [key, town] of Object.entries(towns)) it(`a rider in ${key} stays on out of town to the trip's last stop; nobody leaves a timepoint early`, () => {
        const p = prepare(withLine(town, L));
        let checked = 0;
        p.tt.trips.forEach((t, ti) => {
            if (!L.trips.some((l) => l.id === t.id || l.also?.includes(t.id))) return;
            const c = t.c, n = c.length / 4;
            let last = -1, lastStop = -1;
            for (let k = 0; k < n; k++) if (c[4 * k]! >= 0) { lastStop = k; if (!p.away.has(c[4 * k]!)) last = k; }
            if (last >= 0 && last !== lastStop) { expect(nextCall(p, ti, c[4 * last + 3]!, false), t.id).toBe(last + 1); checked++; }
            expect(nextCall(p, ti, c[4 * lastStop + 3]!, false), t.id).toBe(-1);
            expect(endsInTown(p, ti)).toBe(lastStop === n - 1);
            const sc = schedOf(p, ti);
            for (let k = 0; k < sc.stop.length; k++) if (sc.stop[k]! >= 0) expect(sc.dep[k]! - sc.arr[k]!).toBeGreaterThanOrEqual((p.between.has(sc.stop[k]!) ? DWELL_OUT : MIN_DWELL) - 1e-6);
            for (const k of t.tp ?? []) expect(sc.dep[k]!, `${t.id} at ${p.tt.stops[sc.stop[k]!]!.name}`).toBeGreaterThanOrEqual(t.c[4 * k + 2]! - 1e-6);
        });
        expect(checked).toBeGreaterThan(10);
    });
});
