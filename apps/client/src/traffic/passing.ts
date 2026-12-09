// Where the cars are at one moment, for the animals that step out of their way
// (wildlife/herds.ts `keepClear`). Each car's place comes from its motion segment alone
// (CarView.exact), so every client that knows a car puts it at the same place for the same time,
// and animals dodge it the same way everywhere. Computed once per distinct time.
import type { CarPose } from '@elmhood/traffic';
import type { Passing } from '../wildlife/herds.ts';
import { traffic } from './store.ts';

const list: Passing[] = [];
const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
let at = NaN;
let count = 0;

/** The cars at server time `t` (ms): the first `n` entries of `list`. Reuses its objects. */
export function carsAt(t: number): { list: Passing[]; n: number } {
    if (t !== at) {
        at = t;
        count = 0;
        const view = traffic.view;
        if (view && !traffic.mismatch) {
            for (const id of view.cars.keys()) {
                if (!view.exact(id, t, pose)) continue;
                if (count === list.length) list.push({ x: 0, z: 0, hx: 0, hz: -1, len: 0 });
                const c = list[count++];
                c.x = pose.x; c.z = pose.z; c.hx = -Math.sin(pose.yaw); c.hz = -Math.cos(pose.yaw); c.len = pose.len;
            }
        }
    }
    result.n = count;
    return result;
}
const result = { list, n: 0 };
