// The buses between the towns (line.ts): a line's trips laid over each town's cut ones, on the committed files.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import almhult from '../../../../town/buses.json';
import dio from '../../../../town/areas/dio/buses.json';
import liatorp from '../../../../town/areas/liatorp/buses.json';
import line from '../../../../town/bus-lines/123-157.json';
import { LINES } from '../../../../tools/scripts/busline.ts';
import { departures, DWELL_OUT, MIN_DWELL, pointAt, prepare, runsAt, schedOf, seenAt, serviceBase, type Live } from '@elmhood/buses';
import { endsInTown, nextCall } from './next.ts';
import { LINE_TOWNS, withLine } from './line.ts';

const L = line as unknown as BusTimetable;
const towns: Record<string, BusTimetable> = { '': almhult as unknown as BusTimetable, dio: dio as unknown as BusTimetable, liatorp: liatorp as unknown as BusTimetable };
const none: Live = { delay: new Map(), canceled: new Set() };
const short = (tt: BusTimetable, ti: number) => tt.routes[tt.trips[ti]!.r]!.short;

describe('a line between the towns', () => {
    it('joins the towns the pipeline says it does', () => {
        expect(Object.keys(LINE_TOWNS).sort()).toEqual(LINES.map((l) => l.name).sort());
        for (const l of LINES) expect(LINE_TOWNS[l.name]).toEqual(l.towns.map((t) => (t === 'Älmhult' ? '' : t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())));
    });

    for (const [key, town] of Object.entries(towns)) it(`is laid over ${key || 'Älmhult'}'s own trips of the same id, the others as they were`, () => {
        const m = withLine(town, L), ids = new Set(L.trips.map((t) => t.id));
        expect(m.trips.length).toBe(town.trips.length);
        let over = 0;
        m.trips.forEach((t, i) => {
            const own = town.trips[i]!;
            expect(t.id).toBe(own.id);
            if (!ids.has(t.id)) { expect(t).toBe(own); return; }
            over++;
            // the whole way: every one of the town's calls still there, at the same times, and more beyond it
            const calls = (tt: BusTimetable, c: number[]) => c.flatMap((v, k) => (k % 4 === 0 && v >= 0 ? [`${tt.stops[v]!.id}@${c[k + 1]}`] : []));
            const mine = calls(m, t.c);
            for (const c of calls(town, own.c)) expect(mine).toContain(c);
            expect(mine.length).toBeGreaterThan(calls(town, own.c).length);
        });
        expect(over).toBe(L.trips.length);
        // what isn't the town's is away, and the town's own stops never are
        for (const k of m.away) expect(town.stops.some((s) => s.id === m.stops[k]!.id)).toBe(false);
        expect(m.away.length).toBeGreaterThan(5);
    });

    it('a stop out there has its pole on the verge to the right of its bus, by the front door', () => {
        const p = prepare(L), townIds = new Set(Object.values(towns).flatMap((t) => t.stops.map((s) => s.id)));
        const o = { x: 0, z: 0, dx: 0, dz: 0 };
        let n = 0;
        L.trips.forEach((t) => {
            for (let k = 0; k < t.c.length; k += 4) {
                const st = L.stops[t.c[k]!];
                if (!st || townIds.has(st.id)) continue;
                pointAt(p.lines[t.sh]!, t.c[k + 3]!, o);
                const l = Math.hypot(o.dx, o.dz) || 1, rx = -o.dz / l, rz = o.dx / l;
                const right = (st.x - o.x) * rx + (st.z - o.z) * rz, along = Math.abs((st.x - o.x) * o.dx / l + (st.z - o.z) * o.dz / l);
                expect(right, `${st.name} ${st.code}`).toBeGreaterThan(2.5);
                expect(right, `${st.name} ${st.code}`).toBeLessThan(4);
                expect(along, `${st.name} ${st.code}`).toBeLessThan(3);
                n++;
            }
        });
        expect(n).toBeGreaterThan(100);
    });

    it('stops out there are on the way: Råshult, Stenbrohult kyrka, Stockanäs vägskäl, Värpeshult', () => {
        const names = new Set(L.stops.map((s) => s.name));
        for (const n of ['Råshult', 'Stenbrohult kyrka', 'Stockanäs vägskäl', 'Värpeshult södra', 'Värpeshult norra']) expect(names.has(n)).toBe(true);
    });
});

describe('Älmhult with the line laid over', () => {
    const tt = towns['']!, m = withLine(tt, L), p = prepare(m), before = prepare(tt);
    const DATE = tt.dates.find((d) => d >= '20261215' && new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 2)!;
    const base = serviceBase(DATE);

    it('the boards list 123 and 157 at the station as before (and while the line is on its way)', () => {
        for (const q of [p, before]) {
            const station = new Set(q.tt.stops.flatMap((s, i) => (s.name === 'Älmhult station' ? [i] : [])));
            const deps = departures(q, station, base + 7 * 3600000, none, 60).filter((d) => ['123', '157'].includes(d.line));
            expect(deps.length, `${q === p ? 'with' : 'without'} the line`).toBeGreaterThan(0);
        }
    });

    it("a rider stays on past the town's last stop, through the stops out there and the next town, to the trip's last stop", () => {
        let checked = 0;
        p.tt.trips.forEach((t, ti) => {
            if (!L.trips.some((l) => l.id === t.id)) return;
            const c = t.c, n = c.length / 4;
            let last = -1, lastStop = -1;
            for (let k = 0; k < n; k++) if (c[4 * k]! >= 0) { lastStop = k; if (!p.away.has(c[4 * k]!)) last = k; }
            if (last < 0 || last === lastStop) return;
            // past the town's own last stop the next one is the next stop on the way, out there or in the next town
            expect(nextCall(p, ti, c[4 * last + 3]!, false), `trip ${t.id}`).toBe(last + 1);
            // and past the trip's last stop there is none: everybody is put off there
            expect(nextCall(p, ti, c[4 * lastStop + 3]!, false), `trip ${t.id}`).toBe(-1);
            expect(endsInTown(p, ti)).toBe(lastStop === n - 1);
            checked++;
        });
        expect(checked).toBeGreaterThan(10);
    });

    it("the stops between the towns stand DWELL_OUT, the town's MIN_DWELL; a timepoint is never left early", () => {
        p.tt.trips.forEach((t, ti) => {
            if (!t.tp) return;
            const sc = schedOf(p, ti);
            for (let k = 0; k < sc.stop.length; k++) {
                if (sc.stop[k]! < 0) continue;
                expect(sc.dep[k]! - sc.arr[k]!).toBeGreaterThanOrEqual((p.between.has(sc.stop[k]!) ? DWELL_OUT : MIN_DWELL) - 1e-6);
            }
            for (const k of t.tp) expect(sc.dep[k]!, `${t.id} at ${p.tt.stops[sc.stop[k]!]!.name}`).toBeGreaterThanOrEqual(t.c[4 * k + 2]! - 1e-6);
        });
        expect(p.between.size).toBeGreaterThan(8);
    });

    it('a 123 and a town bus due at one stop queue there together, in one plan', () => {
        // a stop both a 123 and a town line call at, and a town bus made late enough to come while the 123 stands there
        const today = p.dateIdx.get(DATE)!;
        const on = (ti: number) => p.tt.services[p.tt.trips[ti]!.svc]!.includes(today);
        const lineTrips = p.tt.trips.flatMap((t, i) => (short(p.tt, i) === '123' && on(i) ? [i] : []));
        const townTrips = p.tt.trips.flatMap((t, i) => (['1', '2', '3'].includes(short(p.tt, i)) && on(i) ? [i] : []));
        // the schedule's own times (dwell, speeding up and slowing down): the 123 standing at a stop, the town bus
        // made late enough to come in a few seconds after it
        let pick: { a: number; b: number; stop: number; t: number; late: number } | null = null;
        for (const a of lineTrips) {
            const sa = schedOf(p, a);
            for (let k = 0; k < sa.stop.length && !pick; k++) {
                if (sa.stop[k]! < 0 || sa.dep[k]! - sa.arr[k]! < 10) continue;
                for (const b of townTrips) {
                    const sb = schedOf(p, b);
                    for (let j = 0; j < sb.stop.length && !pick; j++) {
                        const late = Math.round(sa.arr[k]! - sb.arr[j]! + 3);
                        if (sb.stop[j] === sa.stop[k] && late > 30 && late < 1800) pick = { a, b, stop: sa.stop[k]!, t: sa.arr[k]!, late };
                    }
                    if (pick) break;
                }
            }
            if (pick) break;
        }
        expect(pick, 'a stop both call at').not.toBeNull();
        const { a, b, stop, t, late } = pick!;
        const live: Live = { delay: new Map([[`${b}|${DATE}`, late]]), canceled: new Set() };
        // the minutes round it: whenever the 123 stands at the stop and the town bus is there too, it is behind it
        const st = p.tt.stops[stop]!, pa = { x: 0, z: 0, dx: 0, dz: 0 }, pb = { ...pa };
        let both = 0;
        for (let u = t - 120; u < t + 300; u += 2) {
            const seen = seenAt(p, base + u * 1000, live);
            const sa = seen.find((s) => s.run.trip === a), sb = seen.find((s) => s.run.trip === b);
            if (!sa || !sb || sa.pose.stop !== stop) continue;
            pointAt(p.lines[p.tt.trips[a]!.sh]!, sa.s, pa);
            pointAt(p.lines[p.tt.trips[b]!.sh]!, sb.s, pb);
            if (Math.hypot(pb.x - st.x, pb.z - st.z) > 60) continue;
            both++;
            // along the 123 and across it (each pulled out to its left by `side`): a bus length apart, or beside it
            const l = Math.hypot(pa.dx, pa.dz) || 1, hx = pa.dx / l, hz = pa.dz / l, dx = pb.x - pa.x, dz = pb.z - pa.z;
            const along = dx * hx + dz * hz, across = Math.abs(dx * -hz + dz * hx + (sb.side - sa.side));
            expect(Math.abs(along) >= 12 || across >= 2.6, `at ${st.name} ${u - t} s: ${along.toFixed(1)} m along, ${across.toFixed(1)} m across`).toBe(true);
        }
        expect(both, `the two at ${st.name} together`).toBeGreaterThan(5);
        expect(runsAt(p, base + 8 * 3600000, none).length).toBeGreaterThan(0);
    });
});
