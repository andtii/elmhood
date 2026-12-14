import { expect, test } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { carryOn, GOES_ON } from './carryOn.ts';
import type { Plan } from './plan.ts';

const T = 1_800_000_000_000, MIN = 60_000;
const call = (id: string, o: Partial<TrainCall> = {}): TrainCall => ({ id, ident: id, kind: 'krosatag', product: '', operator: '', from: '', to: '', dir: 'S', track: '1', ...o });
const plan = (c: TrainCall, t0 = T - 10 * MIN, t1 = T + 10 * MIN, set = c.id) => ({ call: c, cars: [{}], length: 50, phases: [], set, t0, t1 }) as unknown as Plan;
const ids = (l: Plan[]) => l.map((p) => p.call.id);

test('a train under way that no answer tells of goes on for a minute, and is the told one again if it comes back', () => {
    const p = plan(call('8927')), gone = new Map<string, number>();
    let plans = carryOn([p], [], [], gone, T);
    expect(plans).toEqual([p]);
    plans = carryOn(plans, [], [], gone, T + GOES_ON - 1);
    expect(plans).toEqual([p]);
    expect(carryOn(plans, [], [], gone, T + GOES_ON)).toEqual([]);
    const back = plan(call('8927'));
    plans = carryOn(plans, [back], [back.call], gone, T + 30_000);
    expect(plans).toEqual([back]);
    expect(gone.size).toBe(0);
    // lost once more: a whole minute again
    expect(carryOn(plans, [], [], gone, T + GOES_ON + 20_000)).toEqual([back]);
});

test('the sample gives way to the real trains: the made-up one goes on beside them, but never beside itself', () => {
    const p = plan(call('sample-1713', { ident: '1713' })), q = plan(call('17564')), same = plan(call('1713:2026-12-14:1713', { ident: '1713' }));
    expect(ids(carryOn([p], [q], [q.call], new Map(), T))).toEqual(['17564', 'sample-1713']);
    expect(ids(carryOn([p], [q, same], [q.call, same.call], new Map(), T))).toEqual(['17564', '1713:2026-12-14:1713']);
});

test('a cancelled train is gone at once, and one that had ended is not brought back', () => {
    const p = plan(call('1')), x = { ...p.call, canceled: true };
    expect(carryOn([p], [], [x], new Map(), T)).toEqual([]);
    expect(carryOn([plan(call('2'), T - 10 * MIN, T - 1)], [], [], new Map(), T)).toEqual([]);
    expect(carryOn([plan(call('3'), T + 1)], [], [], new Map(), T)).toEqual([]);      // nobody has seen it
});

test('a new time by which it should be through already, or a train without cars, ends it no sooner', () => {
    const p = plan(call('1')), early = plan(call('1'), T - 20 * MIN, T - 1), bare = { ...plan(call('1')), cars: [] };
    expect(carryOn([p], [early], [p.call], new Map(), T)).toEqual([p]);
    expect(carryOn([p], [bare], [p.call], new Map(), T)).toEqual([p]);
    const moved = plan(call('1'), T - 9 * MIN, T + 11 * MIN);
    expect(carryOn([p], [moved], [p.call], new Map(), T)).toEqual([moved]);
});

test('a set that is another train now isn\'t there twice; a freight train that gave way is gone', () => {
    const came = plan(call('11914')), goes = plan(call('11921'), T - MIN, T + 10 * MIN, '11914');
    expect(ids(carryOn([came], [goes], [goes.call], new Map(), T))).toEqual(['11921']);
    const g = plan(call('g1', { kind: 'freight' })), off = { ...g, t1: T - 1 };
    expect(carryOn([g], [off], [], new Map(), T)).toEqual([off]);
});
