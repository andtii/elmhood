// When the trains go by a place along the line (passing.ts), held against where they are drawn: the real tracks, the sample's trains and
// the freight trains, at a place south of Älmhult. The lookout towers' own places: world/lookout/lookout.test.ts.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRANCH, branchRun, sampleTrains, type FreightRun, type TrainCall } from '@elmhood/protocol';
import { at, project, type RailData } from '../world/rail/railData.ts';
import { onLine, type LineStop } from './line.ts';
import { drawnAt } from './lineGraph.ts';
import { freightCall, makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { passingOf, passings, passRows, SURE, type Passing } from './passing.ts';

const data = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')) as RailData & { stops: LineStop[] };
const TOWER = [-841.6, 4672.2] as const;
const now = Date.parse('2026-12-08T13:05:00Z'), MIN = 60_000;
const gods = (dir: string, min: number): FreightRun => ({ id: `gods-${dir}`, dir, at: now + min * MIN, load: 'timber', wagons: 24 });
const calls: TrainCall[] = [...sampleTrains(now), freightCall(gods('S', 20)), freightCall(gods('N', 50))];
const planned = (cs: TrainCall[]): Plan[] => makePlans(cs).map((p) => onLine(p, data, new Map(), drawnAt));
const plans = planned(calls);

describe('the trains that go by a place', () => {
    it('are there when the board says: the front at its time, the last car at the end of it', () => {
        const all = passings(plans, ...TOWER, now), pose: Pose = { line: null!, head: 0, v: 0, flipped: false }, o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 }, wrong: string[] = [];
        expect(all.length).toBeGreaterThan(8);
        expect(new Set(all.map((g) => g.north)).size).toBe(2);
        for (const g of all) {
            const p = plans.find((q) => q.call.id === g.call.id)!;
            for (const [t, back] of [[g.from, 0], [g.to, p.length]] as const) {
                const q = poseAt(p, t, pose);
                if (!q) { wrong.push(`${g.call.id}: nowhere`); continue; }
                at(q.line, q.head - back, o);
                // (abreast of the place: how far along the track it is from there)
                const off = Math.abs((o.x - TOWER[0]) * o.tx + (o.z - TOWER[1]) * o.tz);
                if (off > 3 || Math.hypot(o.x - TOWER[0], o.z - TOWER[1]) > 6) wrong.push(`${g.call.id}: ${off.toFixed(1)} m from it`);
                if (o.tz < 0 !== g.north) wrong.push(`${g.call.id}: goes the other way`);
            }
        }
        expect(wrong).toEqual([]);
        expect(all.map((g) => g.from)).toEqual(all.map((g) => g.from).sort((a, b) => a - b));
    });

    it('is not the time at the station: southwards some minutes after it, northwards before', () => {
        for (const g of passings(plans, ...TOWER, now)) {
            const c = g.call, station = g.north ? c.arrEst ?? c.arr ?? c.dep! : c.depEst ?? c.dep ?? c.arr!, min = (g.from - station) / MIN * (g.north ? -1 : 1);
            // (4.7 km: a fast train takes a minute and a half)
            expect(min, c.id).toBeGreaterThan(1.3);
            expect(min, c.id).toBeLessThan(6);
        }
    });

    it('leaves out who never comes there: a train that ends in the town, the branch, one that is cancelled or gone', () => {
        const c = calls.find((x) => x.dir === 'S' && x.arr && x.dep && !x.pass)!, only = (x: TrainCall) => planned([x]).map((p) => passingOf(p, ...TOWER));
        expect(only(c)[0]).not.toBeNull();
        expect(only({ ...c, dep: undefined })).toEqual([null]);
        expect(only({ ...c, canceled: true })).toEqual([]);
        expect(only(freightCall(branchRun('olof', 'S', now, 'coil', 18)))).toEqual([null]);
        expect(freightCall(branchRun('olof', 'S', now, 'coil', 18)).track).toBe(BRANCH);
        const all = passings(plans, ...TOWER, now), first = all[0]!;
        expect(passings(plans, ...TOWER, first.to - 1)[0]).toEqual(first);
        expect(passings(plans, ...TOWER, first.to + 1).map((g) => g.call.id)).not.toContain(first.call.id);
    });

    it('a place no track is by has none', () => {
        expect(project({ pts: [[0, 0, 0], [10, 0, 0]], cum: [0, 10], len: 10 }, 5, 3).d).toBe(3);
        expect(passings(plans, TOWER[0] - 60, TOWER[1], now)).toEqual([]);
    });
});

describe('what the board says', () => {
    const T = Date.parse('2026-12-10T13:00:00Z');       // 14:00 in Älmhult
    const call = (o: Partial<TrainCall> = {}): TrainCall => ({ id: 'a', ident: '1072', kind: 'oresund', product: 'Öresundståg', operator: '', from: 'Växjö', to: 'Malmö C', dir: 'S', track: '1', arr: T - MIN, dep: T, ...o });
    const row = (c: TrainCall, from: number, now: number, north = false, told = true) => passRows([{ call: c, from, to: from + 5000, north, left: !north } satisfies Passing], now, told, 6)[0]!;

    it('its time here, how long that is, and its time in Älmhult', () => {
        expect(row(call(), T + 3 * MIN, T - 9 * MIN)).toEqual({ time: '14:03', left: 'ca 12 min', soon: false, north: false, to: 'Malmö C', train: 'Öresundståg 1072', station: '14:00', news: '', made: false });
        expect(row(call(), T + 3 * MIN, T + (3 - SURE) * MIN).left).toBe(`${SURE} min`);
        expect(row(call(), T + 3 * MIN, T + 2.5 * MIN)).toMatchObject({ left: 'Strax', soon: true });
        expect(row(call(), T + 3 * MIN, T + 3 * MIN)).toMatchObject({ left: 'Nu!', soon: true });
    });
    it('northwards the time it gets to Älmhult, southwards the time it leaves', () => {
        const c = call({ dir: 'N', arr: T + 10 * MIN, dep: T + 14 * MIN });
        expect(row(c, T + 7 * MIN, T, true).station).toBe('14:10');
        expect(row({ ...c, dir: 'S' }, T + 17 * MIN, T).station).toBe('14:14');
    });
    it('says what is not certain: late, a new time, one that does not stop, a freight train\'s made-up time', () => {
        expect(row(call({ depEst: T + 6 * MIN }), T + 9 * MIN, T).news).toBe('Ny tid 14:06');
        expect(row(call(), T + 9 * MIN, T + 5 * MIN).news).toBe('Försenat');
        // one that has left keeps its station time and isn't late
        expect(row(call({ depAct: T + 10_000 }), T + 3 * MIN, T + 2 * MIN)).toMatchObject({ station: '14:00', news: '' });
        expect(row(call({ pass: true, kind: 'sj', product: 'SJ Snabbtåg' }), T + 2 * MIN, T - MIN).news).toBe('Stannar ej');
        expect(row(freightCall(gods('N', 5)), T + 2 * MIN, T, true)).toMatchObject({ train: 'Godståg', to: 'Norrut', station: '', news: '', made: true });
    });
    it('no more rows than there is room for', () => {
        expect(passRows(passings(plans, ...TOWER, now), now, false, 6)).toHaveLength(6);
    });
});
