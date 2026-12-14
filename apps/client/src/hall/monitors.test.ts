import { test } from 'vitest';
import assert from 'node:assert/strict';
import busesJson from '../../../../town/buses.json';
import { rail } from '../world/rail/railData.ts';
import type { BusTimetable, TrainCall, TrainNear } from '@elmhood/protocol';
import { prepare, serviceBase } from '../buses/plan.ts';
import { busDots, busRows, railAt, REACH, spread, STATION, trainRows, trainsOnLine } from './monitors.ts';

const T = Date.parse('2026-12-10T12:00:00Z'), MIN = 60_000;       // 13:00 in Älmhult
const call = (ident: string, o: Partial<TrainCall> = {}): TrainCall => ({ id: ident, ident, kind: 'oresund', product: 'Öresundståg', operator: '', from: 'Växjö', to: 'Malmö C', dir: 'S', track: '1', ...o });
const near = (ident: string, s: number, dir: number, v = 50, at = T): TrainNear => ({ ident, product: 'Öresundståg', at, s, v, dir });
const none = { delay: new Map<string, number>(), canceled: new Set<string>() };

test('the trains that leave and come, with their new times, without those that only pass', () => {
    const l = [
        call('1', { arr: T + 5 * MIN, dep: T + 6 * MIN, depEst: T + 11 * MIN }),
        call('2', { dep: T + 8 * MIN, canceled: true }),
        call('3', { arr: T + 2 * MIN, dep: T + 2 * MIN, pass: true }),
        call('4', { arr: T - 4 * MIN, arrAct: T - 4 * MIN, dep: T - 3 * MIN, depAct: T - 2 * MIN }),
        call('5', { arr: T - 5 * MIN, arrAct: T - 5 * MIN, dep: T - 4 * MIN, depEst: T + MIN }),
        call('6', { arr: T + 30 * MIN, arrEst: T + 30 * MIN + 20_000 }),
    ];
    const { leaving, coming } = trainRows(l, T, 5, 5, true);
    assert.deepEqual(leaving.map((r) => [r.time, r.news, r.off]), [['12:56', '13:01', false], ['13:08', 'Inställt', true], ['13:06', '13:11', false]]);
    assert.deepEqual(coming.map((r) => [r.time, r.place, r.news]), [['13:05', 'Växjö', ''], ['13:30', 'Växjö', '']]);
    assert.equal(trainRows(l, T, 1, 1, true).leaving.length, 1);
});

test('a train whose time is past stands on the monitors until it is told to have gone', () => {
    const c = call('1', { arr: T - 8 * MIN, arrAct: T - 8 * MIN, dep: T - 6 * MIN, depEst: T - 5 * MIN });
    const rows = (o: Partial<TrainCall>, told = true) => trainRows([call('2', { dep: T + 15 * MIN }), { ...c, ...o }], T, 5, 5, told).leaving.map((r) => [r.time, r.news, r.word]);
    assert.deepEqual(rows({}), [['12:54', 'Försenat', true], ['13:15', '', false]]);
    assert.deepEqual(rows({ depAct: T - MIN }), [['13:15', '', false]]);
    assert.deepEqual(rows({}, false), [['13:15', '', false]], 'the sample has nobody to tell');
});

test('a train is where its GPS says, carried on by its speed, and stops at the station', () => {
    const calls = [call('1', { arr: T + 5 * MIN, arrGps: T + 4 * MIN, dep: T + 6 * MIN }), call('9', { arr: T + MIN, dep: T + MIN, pass: true })];
    const at = (n: TrainNear[], now = T) => trainsOnLine(calls, n, now).map((t) => [t.ident, Math.round(t.s), t.say]);
    assert.deepEqual(at([near('1', 12_000, -1), near('9', 2000, -1)], T + 10_000), [['1', 11_500, 'här om 4 min'], ['9', 1500, 'passerar om 1 min']]);
    assert.deepEqual(at([near('1', 500, -1), near('9', 500, -1)], T + 30_000), [['1', 0, 'står på spår 1'], ['9', -1000, 'mot Malmö C']]);
    assert.equal(at([near('1', 12_000, -1), near('9', 0, -1)], T + 10 * MIN)[0]![1], 9000, 'an old fix isn\'t carried on for ever');
    assert.deepEqual(trainsOnLine([], [near('7', 19_500, 1)], T), [], 'beyond the strip');
});

test('without GPS a train is where its times put it', () => {
    const c = [call('1', { arr: T + 5 * MIN, dep: T + 6 * MIN })], at = (now: number) => trainsOnLine(c, [], now)[0];
    assert.ok(at(T)!.s > 9000 && at(T)!.s < 12_000);
    assert.equal(at(T + 5.5 * MIN)!.s, 0);
    assert.ok(at(T + 8 * MIN)!.s < -1000);
    assert.equal(at(T - 30 * MIN), undefined);
    const starts = [call('2', { dep: T + 30 * MIN })];
    assert.deepEqual(trainsOnLine(starts, [], T), [], 'one that starts here half an hour from now');
    assert.equal(trainsOnLine(starts, [], T + 25 * MIN).length, 1);
});

test('labels never meet and stay on the strip', () => {
    assert.deepEqual(spread([100, 110, 400], 60, 20, 500), [100, 160, 400]);
    const l = spread([480, 485, 490], 60, 20, 500);
    assert.deepEqual(l, [380, 440, 500]);
    assert.deepEqual(spread([], 60, 20, 500), []);
});

test('a place on the line is on the real rails', () => {
    const { edges } = rail;
    for (const s of [-1500, 0, 1200]) {
        const p = railAt(s, edges)!;
        assert.ok(Math.abs(p[0] * 0.4226 - p[1] * 0.9063 - s) < 1, String(s));
    }
    assert.ok(Math.hypot(...railAt(0, edges)!) < 60, 'at the station');
    assert.equal(railAt(REACH, edges), null);
});

test('the next buses from the station, and where the buses are', () => {
    const p = prepare(busesJson as unknown as BusTimetable);
    const day = p.tt.dates.find((d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 3)!, now = serviceBase(day) + 7.5 * 3_600_000;
    const rows = busRows(p, none, now, 8);
    assert.equal(rows.length, 8);
    assert.ok(rows.every((r) => r.to !== STATION && r.line && /^\d\d:\d\d$/.test(r.time)));
    assert.deepEqual([...rows].sort((a, b) => a.time.localeCompare(b.time)), rows);
    assert.ok(rows.some((r) => r.to.startsWith('Via ')) && !rows.some((r) => r.to.startsWith(STATION)), 'the town\'s loops by the way they take');
    const dots = busDots(p, none, now);
    assert.ok(dots.length >= 2 && dots.every((d) => Math.abs(d.x) < 4000 && Math.abs(d.z) < 4000));
    // two late minutes and a cancelled one
    const late = { delay: new Map(p.tt.trips.map((_, i) => [`${i}|${day}`, 120] as const)), canceled: new Set<string>() };
    assert.ok(busRows(p, late, now, 8).every((r) => r.news && !r.off));
});
