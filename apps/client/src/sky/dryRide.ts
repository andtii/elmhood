// The dry room of the bus or the train the player looks out of: no rain or snow falls in it, and no fog lies in it, while one
// sees all of them through its windows.
import type { FloorBox } from '../hall/geom.ts';
import { rideView } from '../rideview/state.ts';
import { rideUi, trainRide } from '../trains/riding.ts';
import { ridden } from '../vehicles/rider.ts';

export type DryBox = FloorBox & { y0: number; y1: number };

/** How far along a train it is dry, before and behind one (m): farther than one sees in the cars. */
const TRAIN = 30;
const box: DryBox = { x: 0, z: 0, dx: 1, dz: 0, hu: 0, hv: 0, y0: 0, y1: 0 };

/** The room (one object, filled anew each time), or null: not in one, or seen from outside (rideview/). */
export function dryRide(): DryBox | null {
    if (rideView.on) return null;
    if (rideUi.inside) {
        const r = trainRide.room;
        if (!r.half) return null;
        return Object.assign(box, { x: r.x, z: r.z, dx: -Math.sin(trainRide.yaw), dz: -Math.cos(trainRide.yaw), hu: TRAIN, hv: r.half + 0.1, y0: r.y + 0.3, y1: r.y + r.ceil + 0.3 });
    }
    const v = ridden(), key = v?.rider.key ?? '', s = v?.shell?.(key), f = s && v!.frame(key);
    if (!s || !f) return null;
    return Object.assign(box, { x: f.x, z: f.z, dx: -Math.sin(f.yaw), dz: -Math.cos(f.yaw), hu: s.len / 2, hv: s.width / 2, y0: f.y, y1: f.y + s.height });
}

/** Is (x, y, z) in it? */
export function inBox(b: DryBox, x: number, y: number, z: number): boolean {
    const ox = x - b.x, oz = z - b.z;
    return y > b.y0 && y < b.y1 && Math.abs(ox * b.dx + oz * b.dz) < b.hu && Math.abs(oz * b.dx - ox * b.dz) < b.hv;
}
