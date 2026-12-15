import { expect, test } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { due, GIVE_UP } from './due.ts';
import { boardRows } from './TrainBoard.tsx';

const T = Date.parse('2026-12-10T07:57:00Z'), MIN = 60_000;       // 08:57 in Älmhult
const call = (ident: string, o: Partial<TrainCall> = {}): TrainCall => ({ id: ident, ident, kind: 'oresund', product: 'Öresundståg', operator: '', from: 'Växjö', to: 'Malmö C', dir: 'S', track: '1', ...o });

test('a late train stays until it has left, with or without a new time', () => {
    const c = call('1', { arr: T - 13 * MIN, dep: T - 13 * MIN });
    expect(due(c, 'dep', T, true)).toEqual({ t: T - 13 * MIN, est: T - 13 * MIN, late: true });
    expect(due({ ...c, depEst: T - 2.5 * MIN }, 'dep', T, true)).toMatchObject({ est: T - 2.5 * MIN, late: false });
    expect(due({ ...c, depAct: T - 20_000 }, 'dep', T, true)).toMatchObject({ est: T - 20_000, late: false });
    expect(due({ ...c, depAct: T - 40_000 }, 'dep', T, true)).toBeNull();
});

test('a train that cannot be here in time is late on the boards before its time, without a new one', () => {
    const c = call('1', { arr: T + 3 * MIN, dep: T + 3 * MIN });
    for (const which of ['dep', 'arr'] as const) {
        expect(due(c, which, T, true)).toMatchObject({ late: false });
        expect(due({ ...c, arrGps: T + 5 * MIN }, which, T, true)).toMatchObject({ late: false });
        expect(due({ ...c, arrGps: T + 8 * MIN }, which, T, true)).toEqual({ t: T + 3 * MIN, est: T + 3 * MIN, late: true });
        // given a new time, it has that
        expect(due({ ...c, arrGps: T + 8 * MIN, arrEst: T + 8 * MIN, depEst: T + 8 * MIN }, which, T, true)).toMatchObject({ est: T + 8 * MIN, late: false });
    }
});

test('it is not expected to leave before it has come', () => {
    expect(due(call('1', { arr: T - 5 * MIN, arrEst: T + 10 * MIN, dep: T - 4 * MIN }), 'dep', T, true)).toMatchObject({ est: T + 10 * MIN, late: false });
});

test('one nobody tells of again, one that is cancelled and one that only passes do not stay', () => {
    const c = call('1', { dep: T });
    expect(due(c, 'dep', T + GIVE_UP, true)).not.toBeNull();
    expect(due(c, 'dep', T + GIVE_UP + 1, true)).toBeNull();
    expect(due({ ...c, canceled: true }, 'dep', T + MIN, true)).toBeNull();
    expect(due(call('2', { pass: true, arr: T, dep: T }), 'dep', T + MIN, true)).toBeNull();
    expect(due(call('2', { pass: true, arr: T, dep: T, arrGps: T + 5 * MIN }), 'dep', T + MIN, true)).not.toBeNull();
});

test('an arrival is over when the train has come, or has left', () => {
    const c = call('1', { arr: T - 5 * MIN, dep: T - 4 * MIN });
    expect(due(c, 'arr', T, true)).toMatchObject({ late: true });
    expect(due({ ...c, arrAct: T - MIN }, 'arr', T, true)).toBeNull();
    expect(due({ ...c, depAct: T - MIN }, 'arr', T, true)).toBeNull();
});

test('where nobody tells what has gone (the sample) a train goes by its time', () => {
    const c = call('1', { arr: T - MIN, dep: T });
    expect(due(c, 'dep', T + 20_000, false)).toMatchObject({ late: false });
    expect(due(c, 'dep', T + MIN, false)).toBeNull();
});

test('the board starts with the train that stands at the platform, not with the next one', () => {
    const rows = boardRows([
        call('3', { arr: T + 15 * MIN, dep: T + 15 * MIN }),
        call('1', { arr: T - 4 * MIN, arrAct: T - 4 * MIN, dep: T - 4 * MIN }),
        call('0', { arr: T - 30 * MIN, dep: T - 29 * MIN, depAct: T - 29 * MIN }),
        call('2', { dep: T + 2 * MIN, depEst: T + 20 * MIN }),
        call('4', { arr: T + 40 * MIN, from: 'Hässleholm' }),
        call('dev0', { dep: T }),
    ], T, true);
    expect(rows.map((r) => [r.c.ident, r.time, r.where, r.news])).toEqual([
        ['1', '08:53', 'Malmö C', 'Försenat'], ['3', '09:12', 'Malmö C', ''], ['2', '08:59', 'Malmö C', 'Ny tid 09:17'], ['4', '09:37', 'från Hässleholm', ''],
    ]);
});
