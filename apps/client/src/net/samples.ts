// What a page has heard of somebody, as it draws them: each state once, at the time the server read it. Pure.
import { wrapAngle, type Entity } from '@elmhood/protocol';

export type Sample = { t: number; e: Entity };
/** They are drawn as they were so long ago (ms). */
export const INTERP_DELAY = 100;
/** States kept of each. */
const KEPT = 20;
/** Two states farther apart than this (ms) are of somebody who stood still between them (stateSend.ts MOVING_EVERY, and a late timer)... */
const STOOD = 300;
/** ...until a tick before the later one, when their page saw that the earlier didn't hold any more. */
const TICK = 1000 / 15;

/** Adds what a snapshot of the server's time `t`, come at `now`, says of them; not when it is what the last one said. */
export function hear(samples: Sample[], e: Entity, t: number, now: number) {
    const last = samples[samples.length - 1];
    if (e.at !== undefined && last?.e.at === e.at) return;
    // (never before the last one: the way here isn't equally long each time)
    const at = e.at === undefined ? now : Math.max(now - Math.max(0, t - e.at), (last?.t ?? -Infinity) + 1);
    samples.push({ t: at, e });
    if (samples.length > KEPT) samples.shift();
}

/** The two samples `t` lies between: `b` the later, or the last one when `t` is after it. */
export function around<S extends { t: number }>(samples: readonly S[], t: number): [a: S, b: S] {
    let i = samples.length - 1;
    while (i > 0 && samples[i - 1]!.t > t) i--;
    return [samples[Math.max(0, i - 1)]!, samples[i]!];
}

/** When they set out from `a` towards `b`, for who is drawn at their place in a bus or a train: their speed there nobody tells. */
export const setsOut = (a: { t: number }, b: { t: number }) => (b.t - a.t > STOOD ? b.t - TICK : a.t);

type Floor = (x: number, z: number) => number | null;

/** On from `e` by its speed for `ms` (a quarter of a second at most); who was above the ground falls no farther than to it. */
function onFrom(e: Entity, ms: number, out: { x: number; y: number; z: number }, ground?: Floor) {
    const dt = Math.max(0, Math.min(0.25, ms / 1000));
    out.x = e.x + e.vx * dt; out.y = e.y + e.vy * dt; out.z = e.z + e.vz * dt;
    if (!ground || out.y >= e.y) return;
    const here = ground(e.x, e.z), there = ground(out.x, out.z);
    if (here !== null && there !== null && e.y > here - 0.1) out.y = Math.max(out.y, Math.min(e.y, there));
}

/** Where somebody is drawn at `now`: on by their speed from what they last told, as that holds until their page tells something
 *  else (stateSend.ts), and to the next over the tick before it. `ground`: its height; net.ts' poseAt has the town's. */
export function poseAt(r: { samples: Sample[] }, now: number, out: { x: number; y: number; z: number; yaw: number; anim: string }, ground?: Floor) {
    const t = now - INTERP_DELAY, [a, b] = around(r.samples, t);
    if (t >= b.t || a === b) {
        onFrom(b.e, t - b.t, out, ground);
        out.yaw = b.e.yaw; out.anim = b.e.anim;
        return out;
    }
    const from = Math.max(a.t, b.t - TICK), u = Math.max(0, (t - from) / (b.t - from));
    onFrom(a.e, Math.min(t, from) - a.t, out, ground);
    out.x += (b.e.x - out.x) * u; out.y += (b.e.y - out.y) * u; out.z += (b.e.z - out.z) * u;
    out.yaw = a.e.yaw + wrapAngle(b.e.yaw - a.e.yaw) * u;
    out.anim = u > 0 ? b.e.anim : a.e.anim;
    return out;
}
