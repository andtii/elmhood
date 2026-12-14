// A Pågatåg that ends in Älmhult and goes back as another one: two plans that follow each other, one set.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { changesAt, sampleOthers, sampleTrains, settleGo, settleLine, settleTurns, type TurnKept, type GoKept, type LineKept, type TrainCall } from '@elmhood/protocol';
import { at, type RailData } from '../world/rail/railData.ts';
import { consist } from './consist.ts';
import { carFrame, newAt } from './carPose.ts';
import { onLine, type LineStop } from './line.ts';
import { makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { canBoard, doorsOpen, rideStops, staying } from './ride.ts';
import { trainsOnLine } from '../hall/monitors.ts';
import { Matrix4 } from 'three';

const day = (hm: string) => Date.parse(`2026-12-14T${hm}+01:00`);
const pose = (): Pose => ({ line: null!, head: 0, v: 0, flipped: false });
const open = (q: Pose) => (q.stand ? doorsOpen(q.since!, q.stays ? Infinity : q.until!) : 0);
/** Where each car stands, by its number and kind: its middle and which way its +x looks. */
function cars(p: Plan, t: number) {
    const q = poseAt(p, t, pose())!, m = new Matrix4();
    return p.cars.map((c) => { expect(carFrame(q.line, q.head, c, m, newAt(), newAt())).not.toBeNull(); const e = m.elements; return { type: c.type, number: c.number, x: e[12]!, y: e[13]!, z: e[14]!, fx: e[0]!, fz: e[2]! }; }).sort((a, b) => a.z - b.z);
}
// as elmhood.com had them on the morning of 14 December 2026
const c11902: TrainCall = { id: '11902:2026-12-14', ident: '11902', kind: 'pagatag', product: 'Pågatågen Exp', operator: 'ARRIVA', from: 'Hässleholm', to: 'Älmhult', dir: 'N', track: '2', arr: day('08:46:00') };
const c11909: TrainCall = { ...c11902, id: '11909:2026-12-14', ident: '11909', from: 'Älmhult', to: 'Hässleholm', dir: 'S', arr: undefined, dep: day('08:58:00') };
const ride = (a: Partial<TrainCall> = {}, b: Partial<TrainCall> = {}) => [{ ...c11902, ...a }, { ...c11909, ...b }];
const here = (ps: Plan[], t: number) => ps.filter((p) => poseAt(p, t, pose()));

describe('a train that turns back in Älmhult', () => {
    const runs: [string, TrainCall[]][] = [
        ['11902 -> 11909', ride({}, { go: day('08:58:30') })],
        ['7 minutes, as 11916 -> 11923', ride({}, { dep: day('08:53:00'), go: day('08:53:30') })],
        ['late, as soon as it has come', ride({ arrEst: day('09:06:00'), arrGps: day('09:06:14') }, { go: day('09:07:44') })],
        ['late, and go not told', ride({ arrEst: day('09:06:00') })],
        ['an arrival reported past go', ride({ arrAct: day('08:58:10') }, { go: day('08:58:30') })],
        ...['1', '2', '3'].map((track): [string, TrainCall[]] => [`track ${track}`, ride({ track }, { track, go: day('08:58:30') })]),
        ['the sample\'s 1708 -> 1709', sampleTrains(day('09:20:00')).filter((c) => c.ident === '1708' || c.ident === '1709')],
    ];
    it.each(runs)('is one train at every moment, the cars standing still: %s', (_, calls) => {
        const ps = makePlans(calls), a = ps.find((p) => p.call.dep == null)!, b = ps.find((p) => p.call.arr == null)!;
        expect(ps.length).toBe(2);
        expect(a.set).toBe(b.set);
        for (let t = a.t0; t <= b.t1; t += 1000) expect(here(ps, t).length, new Date(t).toISOString()).toBe(1);
        const H = b.t0;
        for (let t = H - 1; t <= H + 1; t += 0.25) expect(here(ps, t).length).toBe(1);
        const was = cars(a, H - 500), is = cars(b, H);
        expect(is.length).toBe(was.length);
        was.forEach((w, i) => {
            const n = is[i]!;
            expect([n.type, n.number]).toEqual([w.type, w.number]);
            expect(Math.hypot(n.x - w.x, n.y - w.y, n.z - w.z)).toBeLessThan(0.05);
            expect(n.fx * w.fx + n.fz * w.fz).toBeGreaterThan(0.999);
        });
        // a cab at each end, as any train leads with
        for (const p of [a, b]) { expect(p.cars[0]!.flip).toBe(false); expect(p.cars[p.cars.length - 1]!.flip).toBe(true); expect(p.cars[0]!.offset).toBe(0); }
        expect(b.cars.map((c) => c.number)).toEqual(consist(b.call).map((c) => c.number));
    });

    it('the doors open once and stay open over the change', () => {
        const ps = makePlans(ride({}, { go: day('08:58:30') }));
        let times = 0, last = 0;
        for (let t = ps[0]!.t0; t < day('08:58:30'); t += 250) {
            const q = poseAt(here(ps, t)[0]!, t, pose())!, o = open(q);
            if (o > 0.5 && last <= 0.5) times++;
            if (t > day('08:46:06') && t < day('08:58:21')) expect(o).toBe(1);
            last = o;
        }
        expect(times).toBe(1);
        expect(last).toBe(0);
    });

    it('who came in with it is put off once, and may get on the one that leaves from its first second', () => {
        const calls = ride({}, { go: day('08:58:30') }), [a, b] = makePlans(calls);
        const on = (id: string, dir: string, o: Partial<TrainCall>) => new Map<string, TrainCall>([['Osby', { ...c11902, id, dir, ...o }]]);
        const la = rideStops(a!.call, on(a!.call.id, 'N', { arr: 1, dep: 2 }), () => true), lb = rideStops(b!.call, on(b!.call.id, 'S', { arr: 1, dep: 2 }), () => true);
        expect(canBoard(la, 'Älmhult')).toBe(false);
        expect(canBoard(lb, 'Älmhult')).toBe(true);
        let off = 0;
        for (let t = b!.t0 - 60_000; t < b!.t0 + 60_000; t += 1000 / 60) {
            const p = here([a!, b!], t)[0]!, q = poseAt(p, t, pose())!;
            if (p === a && !off && staying(false, q.until!) === 'off') off = t;
            if (p === b) { expect(staying(true, q.until!)).toBe('stay'); expect(doorsOpen(q.since!, q.until!)).toBe(1); }
        }
        // while it stands, seconds before the change; nobody is in it then
        expect(b!.t0 - off).toBeGreaterThan(8000);
        expect(b!.t0 - off).toBeLessThan(9000);
    });

    it('cancelled or not there, the one that leaves leaves the other as any train that ends here', () => {
        const alone = makePlans(ride({}, { canceled: true }));
        expect(alone.map((p) => p.call.ident)).toEqual(['11902']);
        expect(alone[0]!.t1).toBe(day('08:54:00'));
        expect(makePlans([ride()[0]!])[0]!.t1).toBe(day('08:54:00'));
        // told to leave when it was cancelled: it goes
        expect(makePlans(ride({}, { canceled: true, go: day('08:58:30') })).length).toBe(2);
        // and without the arriving one it stands where it would have, the same cars
        const ps = makePlans(ride({}, { go: day('08:58:30') })), lone = makePlans([ride({}, { go: day('08:58:30') })[1]!])[0]!;
        const t = day('08:57:00');
        expect(cars(lone, t)).toEqual(cars(ps[1]!, t));
        expect(lone.phases.at(-1)!.head(day('08:59:10'))).toBeCloseTo(ps[1]!.phases.at(-1)!.head(day('08:59:10')), 6);
    });

    it('it is never both again once it has changed, whatever the server hears', () => {
        // a late arrival reported by the minute, new estimates, a page that asks every 30 s
        const go = new Map<string, GoKept>(), line = new Map<string, LineKept>();
        const news: [string, number, Partial<TrainCall>][] = [['08:40:00', 0, { arrEst: day('08:55:00') }], ['08:54:30', 0, { arrGps: day('08:55:20') }], ['08:56:20', 0, { arrAct: day('08:55:00') }], ['08:56:40', 1, { depEst: day('09:01:00') }], ['09:00:30', 1, { depEst: day('09:05:00') }], ['09:06:10', 1, { depAct: day('09:06:00') }]];
        const cs = ride();
        let plans: Plan[] = [], since = '', changes = 0;
        for (let t = day('08:30:00'); t < day('09:12:00'); t += 1000) {
            for (const [w, i, o] of news) if (day(w) === t) Object.assign(cs[i]!, o);
            if (t % 30_000 === 0) { const l = cs.map((c) => ({ ...c })); settleGo(l, go, t); settleLine(l, line, t); plans = makePlans(l); }
            const n = here(plans, t);
            expect(n.length).toBeLessThanOrEqual(1);
            if (t > day('08:55:00') && t < day('09:03:00')) expect(n.length).toBe(1);
            const id = n[0]?.call.ident ?? '';
            if (id !== since) { changes++; since = id; }
        }
        expect(changes).toBe(3);             // nothing, 11902, 11909, nothing
    });

    it('an arrival reported minutes late, after the change: still the train that leaves, where it stands', () => {
        const go = new Map<string, GoKept>(), kept = new Map<string, TurnKept>(), cs = ride();
        let plans: Plan[] = [], last = '';
        for (let t = day('08:44:30'); t < day('08:58:00'); t += 1000) {
            if (t === day('08:49:40')) cs[0]!.arrAct = day('08:49:00');
            if (t % 30_000 === 0) { const l = cs.map((c) => ({ ...c })); settleGo(l, go, t); settleTurns(l, kept, t); plans = makePlans(l); }
            const n = here(plans, t), id = n[0]?.call.ident ?? '';
            expect(n.length).toBeLessThanOrEqual(1);
            if (t > day('08:46:00')) { expect(n.length).toBe(1); expect(poseAt(n[0]!, t, pose())!.v).toBe(0); }
            if (last === '11909') expect(id).toBe('11909');
            last = id;
        }
        expect(last).toBe('11909');
    });

    it('on the line each comes and goes once, and neither before it has been in Älmhult', () => {
        const data = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
        const cs = sampleTrains(day('09:20:00')), others = sampleOthers(cs);
        const of = (id: string) => new Map(others.flatMap((b) => b.trains.filter((c) => c.id === id).map((c) => [b.station, c] as [string, TrainCall])));
        const ps = makePlans(cs).filter((p) => p.call.ident === '1708' || p.call.ident === '1709'), [a, b] = ps.map((p) => onLine(p, data, of(p.call.id)));
        expect(a!.t1).toBe(ps[0]!.t1);
        expect(b!.t0).toBe(ps[1]!.t0);
        const halts = (p: Plan) => p.phases.filter((f) => f.stand).map((f) => f.at);
        expect(halts(a!)).toEqual(['Osby', 'Killeberg', 'Älmhult']);
        expect(halts(b!)).toEqual(['Älmhult', 'Killeberg', 'Osby']);
        const q = poseAt(b!, b!.t1 - 1000, pose())!, o = at(q.line, q.head, newAt());
        expect(o.z).toBeGreaterThan(5000);      // south
    });

    it('the maps show one train too', () => {
        const calls = ride({}, { go: day('08:58:30') }), H = changesAt(day('08:46:00'), day('08:58:30'));
        for (let t = day('08:44:00'); t < day('09:00:00'); t += 5000) expect(trainsOnLine(calls, [], t).map((x) => x.ident), new Date(t).toISOString()).toEqual([t < H ? '11902' : '11909']);
    });
});
