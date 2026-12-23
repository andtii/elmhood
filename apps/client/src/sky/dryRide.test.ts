import { afterEach, describe, expect, it } from 'vitest';
import { rideView } from '../rideview/state.ts';
import { rideUi, trainRide } from '../trains/riding.ts';
import { toWorld } from '../vehicles/cabin.ts';
import { Rider, rides } from '../vehicles/rider.ts';
import { dryRide, inBox } from './dryRide.ts';

const rider = new Rider(), f = { x: 100, y: 140, z: -50, yaw: 0.7, slope: 0 };
rides({ kind: 'bus', rider, frame: () => f, next: () => '', letGo: () => rider.forget(), shell: () => ({ len: 12, width: 2.5, height: 3.1 }) });
afterEach(() => { rider.key = ''; rideView.on = false; rideUi.inside = false; trainRide.room.half = 0; });

describe('where it is dry in a vehicle', () => {
    it('is in the bus one rides, as it stands and points, and not beside it', () => {
        expect(dryRide()).toBeNull();
        rider.key = 'a';
        const at = (x: number, y: number, z: number) => { const p = toWorld(f, x, y, z, { x: 0, y: 0, z: 0 }); return inBox(dryRide()!, p.x, p.y, p.z); };
        for (const [x, z] of [[0, 0], [1, 5.5], [-1, -5.5]] as const) expect(at(x, 1.5, z), `${x}, ${z}`).toBe(true);
        for (const [x, y, z] of [[1.5, 1.5, 0], [0, 1.5, 6.5], [0, 3.5, 0], [5.5, 1.5, 1]] as const) expect(at(x, y, z), `${x}, ${y}, ${z}`).toBe(false);
    });
    it('is nowhere when the ride is seen from outside', () => {
        rider.key = 'a'; rideView.on = true;
        expect(dryRide()).toBeNull();
    });
    it('is in the car of a train, all along it, by the line it runs on', () => {
        rideUi.inside = true;
        expect(dryRide()).toBeNull();   // (not known yet where)
        Object.assign(trainRide.room, { x: 10, y: 141, z: 20, half: 1.35, ceil: 3.4 }); trainRide.yaw = Math.PI / 2;
        const b = dryRide()!;
        expect([inBox(b, 10, 143, 20), inBox(b, -10, 143, 21), inBox(b, 10, 143, 22), inBox(b, 10, 145, 20)]).toEqual([true, true, false, false]);
    });
});
