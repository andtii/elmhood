// The ride itself (riding.ts, carPose.ts) as the timetable changes under it: what ends it, and what doesn't.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { StationBoard, TrainCall } from '@elmhood/protocol';
import { clock } from '../physics/loop.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { travel } from '../state.ts';
import { insideOf } from './inside/walk.ts';
import { currentPlans } from './carPose.ts';
import { GOES_ON } from './carryOn.ts';
import { lineGraph } from './lineGraph.ts';
import { rideUi, trainRide, trainStep } from './riding.ts';
import { askTrains } from './timetable.ts';

const GO = Date.parse('2026-12-14T15:55:22Z'), MIN = 60_000;
// 17564 to Diö, as it left when the server was restarted on 14 December
const call: TrainCall = { id: '17564:2026-12-14:17564', ident: '17564', kind: 'krosatag', product: 'Krösatågen', operator: 'SJ', from: 'Hässleholm', to: 'Växjö', dir: 'N', track: '2', arr: GO - 142_000, dep: GO - 142_000, came: GO - 90_000, go: GO, lineArr: GO - 90_000, lineDep: GO };
const others: StationBoard[] = [{ station: 'Diö', trains: [{ ...call, track: '2', arr: GO + 8 * MIN, dep: GO + 8 * MIN, came: undefined, go: undefined }] }];
const body = { curr: { x: 0, y: 0, z: 0 }, reset() {}, moveTo() {}, place() {} } as unknown as PlayerBody;

const tell = (source: string, trains: TrainCall[], more: StationBoard[] = others) => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now: Date.now(), source, note: '', updated: Date.now(), trains, others: more })));
    return askTrains();
};
/** Rides on until `t`, a tick a second. Is one still in the train? */
const rideTo = (t: number) => {
    for (let x = Date.now(); x <= t; x += 1000) { vi.setSystemTime(x); clock.t = x; trainStep(body, true, false, 1, { ahead: 0, run: false }); if (!trainRide.id) return false; }
    return true;
};

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(GO - 30_000); clock.t = GO - 30_000;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    lineGraph.data = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/line.gen.json'), 'utf8')); lineGraph.version++;
    travel.target = null;
    await tell('live', [call]);
    Object.assign(trainRide, { id: call.id, car: 0, door: 0, spot: null, type: null, home: { x: 1, z: 2, yaw: 0 }, last: 'Älmhult', from: 'Älmhult', hold: false });
    expect(rideTo(GO + 10_000)).toBe(true);
});
afterEach(() => { trainRide.id = ''; trainRide.spot = null; travel.target = null; vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

test('a server that has just started has no trains yet: one rides on', async () => {
    await tell('loading', [], []);
    expect(rideTo(GO + 16_000)).toBe(true);
    await tell('live', [call]);
    expect(rideTo(GO + 5 * MIN)).toBe(true);
    expect(travel.target).toBeNull();
});

test('the trains come from another source, or an answer lacks this one: one rides on, for a minute', async () => {
    await tell('sample', [], []);
    expect(rideTo(GO + 10_000 + GOES_ON - 2000)).toBe(true);
    expect(currentPlans().map((p) => p.call.id)).toEqual([call.id]);      // everybody sees it go on
    await tell('live', [call]);
    expect(rideTo(GO + 4 * MIN)).toBe(true);
    await tell('live', []);
    expect(rideTo(GO + 4 * MIN + GOES_ON + 3000)).toBe(false);
    expect(travel.target).not.toBeNull();                                  // put at the station
    expect(currentPlans()).toEqual([]);
});

test('a new time by which it would be through already: one rides on', async () => {
    const t = GO - 40 * MIN;
    await tell('live', [{ ...call, arr: t, dep: t, came: t - 90_000, go: t, lineArr: t - 90_000, lineDep: t }]);
    expect(rideTo(GO + 30_000)).toBe(true);
});

test('a train whose cars can no longer be walked in is ridden on unseen', async () => {
    const p = currentPlans()[0]!, car = p.cars.findIndex((_, i) => insideOf(p.cars, i));
    expect(car).toBeGreaterThanOrEqual(0);
    Object.assign(trainRide, { car, spot: { car, x: 0, y: 1, z: 0, yaw: 0, seat: -1 }, type: p.cars[car]!.type });
    rideUi.inside = true;
    await tell('live', [{ ...call, kind: 'sj' }]);
    expect(currentPlans()[0]!.cars.some((_, i) => insideOf(currentPlans()[0]!.cars, i))).toBe(false);
    expect(rideTo(GO + 30_000)).toBe(true);
    expect([trainRide.spot, rideUi.inside]).toEqual([null, false]);
});

test('a cancelled train ends the ride at once', async () => {
    await tell('live', [{ ...call, canceled: true, go: undefined }]);
    expect(rideTo(GO + 12_000)).toBe(false);
});

test('in Diö, where it goes on to no town with ground, one is there', () => {
    expect(rideTo(GO + 12 * MIN)).toBe(false);
    expect(travel.target).toBeNull();
    expect(rideUi.note).toContain('Diö');
});
