// A line laid from one operator's feed with the other operator's copies of its buses folded in (busline.ts foldTrips).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';
import { foldTrips, type BusLine } from './busline.ts';

const LINE: BusLine = { name: 't', op: 'a', towns: ['A', 'B'], routes: ['562'], fold: true };
// stops: 0 and 1 in town A, 2 and 3 in town B (both operators know B's by the same ids)
const stop = (id: string) => ({ id, name: id, code: '', x: 0, z: 0, pole: [] });
const trip = (id: string, svc: number, calls: [number, number][], r = 0) =>
    ({ id, r, svc, head: '', sh: 0, start: calls[0]![1], c: calls.flatMap(([s, t]) => [s, t, t, 0]), hs: [] });
function tt(stops: string[], trips: ReturnType<typeof trip>[], dates = ['20261215', '20261219']): BusTimetable {
    return {
        feed: 'x', dates, services: [[0], [1]], routes: [{ id: 'r', short: '562', long: '', colour: '' }, { id: 'o', short: '9', long: '', colour: '' }],
        stops: stops.map(stop), shapes: [], trips,
    } as unknown as BusTimetable;
}

test("each trip gets the other operator's copy of the same bus: same route, a day both run, within FOLD_S at the stops both have", () => {
    const line = tt(['a0', 'a1', 'b2', 'b3'], [
        trip('K1', 0, [[0, 3600], [1, 3700], [2, 4800], [3, 4900]]),
        trip('K2', 0, [[0, 7200], [1, 7300], [2, 8400], [3, 8500]]),
        trip('K3', 1, [[0, 7200], [1, 7300], [2, 8400], [3, 8500]]),          // Saturday's
        trip('K4', 0, [[0, 9000], [1, 9100], [2, 10200], [3, 10300]]),         // no twin
    ]);
    const other = tt(['b2', 'b3'], [
        trip('S2', 0, [[0, 8410], [1, 8520]]),
        trip('S1', 0, [[0, 4829], [1, 4900]]),
        trip('S3', 1, [[0, 8400], [1, 8500]]),
        trip('S4', 0, [[0, 10200 + 400], [1, 10300 + 400]]),                   // 400 s off: another bus
        trip('X', 0, [[0, 10200], [1, 10300]], 1),                             // another line
    ]);
    const f = foldTrips(LINE, line, [other]);
    assert.deepEqual([...f.entries()], [['K1', ['S1']], ['K2', ['S2']], ['K3', ['S3']]]);
});

test('a copy is folded into one trip only, and one stop in common is not enough', () => {
    const line = tt(['a0', 'b2', 'b3'], [trip('K1', 0, [[0, 3600], [1, 4800], [2, 4900]]), trip('K2', 0, [[0, 3610], [1, 4810], [2, 4910]])]);
    const other = tt(['b2', 'b3'], [trip('S1', 0, [[0, 4805], [1, 4905]])]);
    assert.deepEqual([...foldTrips(LINE, line, [other]).keys()], ['K1']);
    const one = tt(['b2'], [trip('S1', 0, [[0, 4800]])]);
    assert.equal(foldTrips(LINE, line, [one]).size, 0);
});
