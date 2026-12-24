// What another player means to our lift: how high their car is, and whether they hold the doors. Pure, tested.
import { INTERP_DELAY, around, poseAt, setsOut, type Sample } from '../net/samples.ts';
import { inDoorway, inShaft } from './geom.ts';
import type { Lift } from './types.ts';

const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
const out = { /** the car's floor on their page, null: nobody in the shaft */ y: null as number | null, /** they say they ride in it */ rides: false, /** one stands in the doorway at our stop */ held: false };
/** How high the floor of the car they say they are in is: their feet less their place in it, so a hop in it is no ride. */
const floor = ({ e }: Sample) => e.y - (e.aboard?.y ?? 0);

/** The others at lift `l`, whose car on our page stands at `s.stop`. Of several riders whoever's car is farthest from there: it went first. */
export function othersIn(l: Lift, s: { stop: number }, all: Iterable<{ samples: Sample[] }>, now: number): Readonly<typeof out> {
    const here = l.stops[s.stop]!, lo = l.stops[0]!.y - 1, hi = l.stops[l.stops.length - 1]!.y + 3;
    out.y = null; out.rides = out.held = false;
    for (const r of all) {
        const n = r.samples.length, last = r.samples[n - 1];
        if (!last || Math.abs(last.e.x - l.x) + Math.abs(last.e.z - l.z) > 12) continue;
        if (last.e.aboard?.t === l.id) {
            const t = now - INTERP_DELAY, [a, b] = around(r.samples, t), to = b.e.aboard ? floor(b) : floor(last), from = a.e.aboard ? floor(a) : to;
            const set = setsOut(a, b), y = from + (to - from) * Math.max(0, Math.min(1, (t - set) / Math.max(1, b.t - set)));
            if (!out.rides || Math.abs(y - here.y) > Math.abs(out.y! - here.y)) out.y = y;
            out.rides = true;
        }
        poseAt(r, now, pose);
        if (inDoorway(l, here.side, here.y, pose.x, pose.y, pose.z)) out.held = true;
        if (!out.rides && out.y === null && inShaft(l, pose.x, pose.z) && pose.y > lo && pose.y < hi) out.y = pose.y;
    }
    return out;
}
