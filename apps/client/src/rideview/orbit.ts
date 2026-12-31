// The view of one's bus or train from outside (pure, tested in orbit.test.ts): a camera on a ball
// round a point above the roof, turned freely all round and zoomed, and how it keeps clear of what
// is in its way. rideCam.ts runs it.
import { wrapAngle } from '@elmhood/protocol';

export type Kind = 'bus' | 'train' | 'boat' | 'balloon' | 'plane' | 'taxi';

/** The point the camera turns round, above the rider's feet (m): over the roof of what they sit in. */
export const OVER: Record<Kind, number> = { bus: 3.7, train: 4.6, boat: 3.4, balloon: 6, plane: 3.2, taxi: 1.9 };
/** Just over the roof, above the feet (m): from there up the way is looked over (a bridge, a tunnel). */
export const ROOF: Record<Kind, number> = { bus: 3.2, train: 3.4, boat: 2.6, balloon: 3, plane: 2.6, taxi: 1.6 };
/** How far away the camera is at first, at least and at most (m). */
export const DIST: Record<Kind, { start: number; min: number; max: number }> = {
    bus: { start: 15, min: 6, max: 45 }, train: { start: 24, min: 8, max: 70 }, boat: { start: 18, min: 7, max: 60 }, balloon: { start: 42, min: 20, max: 80 }, plane: { start: 20, min: 11, max: 70 }, taxi: { start: 9, min: 5, max: 35 },
};
/** How high it looks from (rad over the horizon): never lower than the point it turns round, so the
 *  roof isn't in the way, and never quite straight above. */
export const LOW = 0.05, HIGH = 1.35, START_UP = 0.36;
/** This far in front of what is in the way (m), and over the ground. */
export const MARGIN = 0.6, OFF_GROUND = 1.5;
/** How fast it goes out again once the way is clear (1/s), and turns with the vehicle (1/s). */
export const OUT = 1.6, ZOOM_IN = 8, FOLLOW = 2.5;

/** `side`: how far round it looks from the way the vehicle goes (rad, as a yaw); `up`; `dist` as wanted; `now` as it is. */
export type Orbit = { side: number; up: number; dist: number; now: number; yaw: number; lift: number; hid: number; over: number };
/** On a picture higher than wide (a phone held upright) it starts this much farther away. */
export const UPRIGHT = 1.35;
export type P3 = { x: number; y: number; z: number };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A new view: from behind and above a vehicle that goes along `yaw`, coming out from it. */
export const start = (kind: Kind, yaw: number, aspect = 1): Orbit => ({ side: 0, up: START_UP, dist: DIST[kind].start * (aspect < 1 ? UPRIGHT : 1), now: DIST[kind].min, yaw, lift: 0, hid: 0, over: OVER[kind] });

/** Turned by the mouse, a finger or a stick: `side` as a yaw, `up` down from above (rad). */
export function turn(o: Orbit, side: number, up: number) {
    o.side = wrapAngle(o.side + side);
    o.up = clamp(o.up + up, LOW, HIGH);
}

/** Zoomed: `k` times as far away. */
export function zoom(o: Orbit, kind: Kind, k: number) {
    if (k > 0 && Number.isFinite(k)) o.dist = clamp(o.dist * k, DIST[kind].min, DIST[kind].max);
}

/** Turns along with the vehicle, softly (its heading `yaw`). */
export function follow(o: Pick<Orbit, 'yaw'>, yaw: number, dt: number) {
    o.yaw += wrapAngle(yaw - o.yaw) * (1 - Math.exp(-FOLLOW * dt));
}

/** Which way the camera lies from the point it turns round (a unit vector): behind where it looks. */
export function away(o: Orbit, out: P3, up = Math.min(HIGH, o.up + o.lift)): P3 {
    const a = o.yaw + o.side, c = Math.cos(up);
    out.x = Math.sin(a) * c; out.y = Math.sin(up); out.z = Math.cos(a) * c;
    return out;
}

/** Higher by this much at a time when a house is in the way (rad), and how fast it rises and sinks (1/s). */
export const STEP = 0.16, RISE = 5, SINK = 0.7;
/** It looks this far ahead for a house (s of the way), so it has risen by the time it is there. */
export const SOON = 0.9;

/** Over the houses rather than into them: how high it must look from to see all the way out (`clear`:
 *  whether it does from that high), eased there. With none high enough it stays, and `reach` pulls it in. */
export function rise(o: Orbit, clear: (up: number) => boolean, dt: number) {
    let want = 0;
    if (!clear(o.up)) {
        want = -1;
        for (let up = o.up + STEP; want < 0 && up < HIGH + STEP; up += STEP) if (clear(Math.min(up, HIGH))) want = Math.min(up + STEP, HIGH) - o.up;   // (a step more: over the eaves, not along them)
        if (want < 0) want = 0;
    }
    o.lift += (want - o.lift) * (1 - Math.exp(-(want > o.lift ? RISE : SINK) * dt));
}

/** This long (s) it may follow from beyond what hides the vehicle, where it stands free under the sky:
 *  over a bridge the vehicle runs under, it goes on over it as one filming from the air would. */
export const HIDDEN = 4;

/** How far out it is this frame: `free` is how far one sees that way (m; Infinity: nothing there),
 *  `open`: there is only sky over the place all the way out. Else in at once, so it is never inside a
 *  house; out again softly. */
export function reach(o: Orbit, free: number, open: boolean, dt: number): number {
    const hidden = free - MARGIN < o.now;
    o.hid = hidden ? o.hid + dt : 0;
    if (hidden && open && o.hid < HIDDEN) return o.now;
    return o.now = towards(o.now, o.dist, free, dt);
}

/** A camera `now` m out that would be `want` m out, where one sees `free` m that way: in at once to
 *  MARGIN short of what is there, out again softly (the third-person camera, player/Player.tsx, too). */
export function towards(now: number, want: number, free: number, dt: number): number {
    const ease = 1 - Math.exp(-(want < now ? ZOOM_IN : OUT) * dt);
    return Math.max(0.3, Math.min(now + (want - now) * ease, free - MARGIN));
}

/** Whether a third-person camera `now` m out is so near that one's own figure isn't drawn; `was`: it was so last frame.
 *  Out again only from a good bit farther, so a camera that moves to and fro at a wall doesn't have the figure come and go. */
export const tooClose = (now: number, was: boolean) => now < (was ? 1.7 : 1.2);

/** So far to either side of the player's middle the third-person camera looks for them too (m): with a corner before a shoulder half of
 *  them is hidden, though the way to their middle is free. The two looks run together at the camera, so a wall one walks beside meets neither. */
export const SHOULDER = 0.3;
/** Standing half hidden so long (s), the camera swings a little round the player to see them whole: at most so far (radians), a step at a time.
 *  With nothing better there it looks again after a while (s). */
export const HALF_HID = 0.35, SWING = 0.36, SWING_STEP = 0.06, AGAIN = 2;
/** 1/s: how softly it swings, there and back. */
const SWINGS = 3;
export type Aside = { t: number; to: number; now: number };
/** How far round the camera is this frame (radians). `still`: standing, and not looking round: on the move it goes back and stays. `whole`: whether
 *  one is seen whole from so far round. (Only then, and never nearer instead: measured along the town's streets and round its houses, a camera
 *  that came in for a corner too went to and fro more, and hardly showed more.) */
export function swing(s: Aside, still: boolean, whole: (round: number) => boolean, dt: number): number {
    if (!still) s.t = s.to = 0;
    else if ((s.t = whole(s.to) ? 0 : s.t + dt) > HALF_HID) {
        // (from where it has swung too: the camera may have gone farther out since, on a bicycle just taken)
        s.t = -AGAIN;
        for (let a = SWING_STEP; a < SWING + 0.01; a += SWING_STEP) { const to = whole(a) ? a : whole(-a) ? -a : 0; if (to) { s.to = to; break; } }
    }
    s.now += (s.to - s.now) * (1 - Math.exp(-SWINGS * dt));
    if (Math.abs(s.to - s.now) < 0.001) s.now = s.to;
    return s.now;
}
