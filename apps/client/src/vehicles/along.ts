// The others who ride in a vehicle whose place every page works out from the clock (a bus, a boat): their snapshots come
// late and the vehicle moves on, so somebody whose samples lie inside one is drawn at the same place in it now. A kind of
// vehicle joins with `ridesAlong`. Tested in along.test.ts.
import { wrapAngle, type Aboard } from '@elmhood/protocol';
import { around, setsOut } from '../net/samples.ts';
import { inside, toLocal, toWorld, type Cabin, type CabinFrame, type P3 } from './cabin.ts';

/** How late a sample is, about (ms): the way to the server and back to us (its wait there is taken off: samples.ts). */
const LATE = 60;

export type Kind<V> = {
    /** those there are now; none: nothing is worked out */
    all(): Iterable<V>;
    /** the room in one, null: it has none now */
    cabin(v: V): Cabin | null;
    /** where it is drawn now */
    frame(v: V): CabinFrame;
} & ({
    /** its riders' states say it is this one, and where in it they are (protocol aboard.ts, `placeAboard`) */
    key(v: V): string; near?: undefined; was?: undefined;
    /** pages may have it at different heights (a lift): only a rider whose own is within this of ours (m) is drawn in ours */ apart?: number;
} | {
    key?: undefined; apart?: undefined;
    /** only one with its middle this near the sample (m) is looked into: half its length and some to spare */
    near: number;
    /** where it was `ago` ms ago, into `out` (which has its yaw and slope now); false: nowhere */
    was(v: V, ago: number, out: CabinFrame): boolean;
});
const kinds: Kind<unknown>[] = [];
export function ridesAlong<V>(k: Kind<V>) { kinds.push(k as Kind<unknown>); }

const la = { x: 0, y: 0, z: 0 }, lb = { x: 0, y: 0, z: 0 }, tf: CabinFrame = { x: 0, y: 0, z: 0, yaw: 0, slope: 0 };
type Sample = { t: number; e: { x: number; y: number; z: number; yaw: number; aboard?: Aboard } };
/** `speed`, `dir`: how they walk in it (m/s, and against the way they look), not how fast it goes. */
type Pose = { x: number; y: number; z: number; yaw: number; speed?: number; dir?: number };

/** So long after somebody's last step (ms) they have stopped. */
const STOPPED = 120;
const cm = (v: number) => Math.round(v * 100) / 100;
/** The player's place in the vehicle `key`, as their state says it (`aboard`: x ahead, z to the right): `l` and `yaw` in its frame. */
export const placeAboard = (key: string, l: P3, yaw: number, seat: number): Aboard => ({ t: key, c: 0, x: cm(-l.z), y: Math.max(0, cm(l.y)), z: cm(l.x), yaw: cm(-wrapAngle(yaw)), ...(seat >= 0 ? { s: seat } : {}) });
const read = (a: Aboard, out: P3) => { out.x = a.z; out.y = a.y; out.z = -a.x; };

/**
 * A remote player who was inside the same vehicle is drawn where they were in it, in the vehicle as it is
 * now: so they ride along smoothly instead of lagging out of its back. Their state says the place in it where the kind has
 * a `key`; else it is reckoned from where they were in the world, and when.
 * `now`: performance.now(); `pose` is poseAt's (net.ts) and is corrected in place.
 */
export function alongVehicle(r: { samples: Sample[] }, now: number, pose: Pose, delay: number): boolean {
    if (!r.samples.length) return false;
    const [a, b] = around(r.samples, now - delay), said = b.e.aboard;
    for (const k of kinds) for (const v of k.all()) {
        const p = k.cabin(v);
        if (!p || (k.key && said?.t !== k.key(v))) continue;
        const f = k.frame(v);
        if (k.apart && said && Math.abs(b.e.y - said.y - f.y) > k.apart) continue;
        let ya: number, yb: number;
        if (k.key && said) {
            const was = a.e.aboard?.t === said.t ? a.e.aboard : said;
            read(was, la); read(said, lb);
            ya = -was.yaw; yb = -said.yaw;
        } else {
            if (r.samples.length < 2 || Math.hypot(f.x - b.e.x, f.z - b.e.z) > (k.near ?? 0)) continue;
            tf.yaw = f.yaw; tf.slope = f.slope; tf.roll = f.roll;
            if (!k.was!(v, now - a.t + LATE, tf)) continue;
            toLocal(tf, a.e.x, a.e.y, a.e.z, la);
            ya = a.e.yaw - tf.yaw;
            if (!inside(p, la)) continue;
            if (!k.was!(v, now - b.t + LATE, tf)) continue;
            toLocal(tf, b.e.x, b.e.y, b.e.z, lb);
            yb = b.e.yaw - tf.yaw;
            if (!inside(p, lb)) continue;
        }
        // between the two, as poseAt goes, and on into the vehicle as drawn now
        const from = setsOut(a, b), at = now - delay, u = Math.max(0, Math.min(1, (at - from) / Math.max(1, b.t - from)));
        const x = la.x + (lb.x - la.x) * u, y = la.y + (lb.y - la.y) * u, z = la.z + (lb.z - la.z) * u, dx = lb.x - la.x, dz = lb.z - la.z;
        toWorld(f, Math.max(-p.wall + 0.3, Math.min(p.wall - 0.3, x)), Math.max(p.floor, y), z, pose);
        const yaw = ya + wrapAngle(yb - ya) * u;
        pose.yaw = f.yaw + yaw;
        pose.speed = at > b.t + STOPPED ? 0 : Math.hypot(dx, dz) / Math.max(0.03, (b.t - from) / 1000);
        pose.dir = pose.speed > 0.05 ? Math.atan2(-dx, -dz) - yaw : 0;
        return true;
    }
    return false;
}
