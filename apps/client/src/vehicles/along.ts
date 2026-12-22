// The others who ride in a vehicle whose place every page works out from the clock (a bus, a boat): their snapshots come
// late and the vehicle moves on, so somebody whose samples lie inside one is drawn at the same place in it now. A kind of
// vehicle joins with `ridesAlong`. Tested in along.test.ts.
import { wrapAngle } from '@elmhood/protocol';
import { around, setsOut } from '../net/samples.ts';
import { inside, toLocal, toWorld, type Cabin, type CabinFrame } from './cabin.ts';

/** How late a sample is, about (ms): the way to the server and back to us (its wait there is taken off: samples.ts). */
const LATE = 60;

export type Kind<V> = {
    /** only one with its middle this near the sample (m) is looked into: half its length and some to spare */
    near: number;
    /** those there are now; none: nothing is worked out */
    all(): Iterable<V>;
    /** the room in one, null: it has none now */
    cabin(v: V): Cabin | null;
    /** where it is drawn now */
    frame(v: V): CabinFrame;
    /** where it was `ago` ms ago, into `out` (which has its yaw and slope now); false: nowhere */
    was(v: V, ago: number, out: CabinFrame): boolean;
};
const kinds: Kind<unknown>[] = [];
export function ridesAlong<V>(k: Kind<V>) { kinds.push(k as Kind<unknown>); }

const la = { x: 0, y: 0, z: 0 }, lb = { x: 0, y: 0, z: 0 }, tf: CabinFrame = { x: 0, y: 0, z: 0, yaw: 0, slope: 0 };
type Sample = { t: number; e: { x: number; y: number; z: number; yaw: number } };
type Pose = { x: number; y: number; z: number; yaw: number };

/**
 * A remote player who was inside the same vehicle is drawn where they were in it, in the vehicle as it is
 * now: so they ride along smoothly instead of lagging out of its back.
 * `now`: performance.now(); `pose` is poseAt's (net.ts) and is corrected in place.
 */
export function alongVehicle(r: { samples: Sample[] }, now: number, pose: Pose, delay: number): boolean {
    if (r.samples.length < 2) return false;
    const [a, b] = around(r.samples, now - delay), from = setsOut(a, b);
    for (const k of kinds) for (const v of k.all()) {
        const p = k.cabin(v), f = k.frame(v);
        if (!p || Math.hypot(f.x - b.e.x, f.z - b.e.z) > k.near) continue;
        tf.yaw = f.yaw; tf.slope = f.slope;
        if (!k.was(v, now - a.t + LATE, tf)) continue;
        toLocal(tf, a.e.x, a.e.y, a.e.z, la);
        const ya = a.e.yaw - tf.yaw;
        if (!inside(p, la)) continue;
        if (!k.was(v, now - b.t + LATE, tf)) continue;
        toLocal(tf, b.e.x, b.e.y, b.e.z, lb);
        const yb = b.e.yaw - tf.yaw;
        if (!inside(p, lb)) continue;
        // between the two, as poseAt goes, and on into the vehicle as drawn now
        const u = Math.max(0, Math.min(1, (now - delay - from) / Math.max(1, b.t - from)));
        const x = la.x + (lb.x - la.x) * u, y = la.y + (lb.y - la.y) * u, z = la.z + (lb.z - la.z) * u;
        toWorld(f, Math.max(-p.wall + 0.3, Math.min(p.wall - 0.3, x)), Math.max(p.floor, y), z, pose);
        pose.yaw = f.yaw + ya + wrapAngle(yb - ya) * u;
        return true;
    }
    return false;
}
