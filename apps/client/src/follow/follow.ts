// Following another player (Follow.tsx, state.ts): whom one may follow, and how to walk after them
// (pure, tested in follow.test.ts). One walks with one's own body, so walls, water and houses stop
// one as they stop anybody; only when they get far ahead (a bus, a train, a flight, the map) does one
// jump to their side.

export type Spot = { x: number; y: number; z: number };
export type Other = Spot & { id: number; name: string };

/** One may follow somebody this near (m). */
export const NEAR = 4;
/** Walking after them, one stops this far behind (m), and starts again a little further. */
export const KEEP = 2.2, GO = 3;
/** Beyond this (m) one runs. */
export const RUN_AT = 7;
/** Beyond this (m), or this much higher or lower (on a train, up a floor), one jumps to their side. */
export const JUMP_AT = 30, JUMP_UP = 4;
/** How fast one turns towards them (rad/s). */
export const TURN = 5;

/** The nearest of `others` within `within` m of `me`, or null. */
export function nearest(me: Spot, others: readonly Other[], within = NEAR): Other | null {
    let best: Other | null = null, d = within;
    for (const o of others) {
        const k = Math.hypot(o.x - me.x, o.z - me.z);
        if (k <= d && Math.abs(o.y - me.y) < 2.5) { best = o; d = k; }
    }
    return best;
}

/** The way one faces (three.js rotation.y; one walks along (-sin, -cos)) to look from `a` at `b`. */
export const yawTo = (a: Spot, b: Spot) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Step = { yaw: number; ahead: number; run: boolean; jump: boolean; walking: boolean };
/** One step after `them`: which way to face, how hard to push ahead (0..1), whether to run, and
 *  whether to jump to their side instead. `walking`: whether one was walking after them last step
 *  (so one doesn't start and stop at the same distance). */
export function followStep(me: Spot, yaw: number, them: Spot, dt: number, walking: boolean): Step {
    const d = Math.hypot(them.x - me.x, them.z - me.z);
    if (d > JUMP_AT || Math.abs(them.y - me.y) > JUMP_UP) return { yaw, ahead: 0, run: false, jump: true, walking: false };
    const go = walking ? d > KEEP : d > GO;
    if (!go) return { yaw, ahead: 0, run: false, jump: false, walking: false };
    const off = wrap(yawTo(me, them) - yaw), turn = Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
    // mostly turn on the spot first when they are behind
    const ahead = Math.abs(off) > 1.2 ? 0.2 : 1;
    return { yaw: yaw + turn, ahead, run: d > RUN_AT, jump: false, walking: true };
}

/** Where to land beside them when jumping: a little behind where they face, on the ground there. */
export function besideOf(them: Spot & { yaw: number }): { x: number; z: number; yaw: number } {
    return { x: them.x + Math.sin(them.yaw) * KEEP, z: them.z + Math.cos(them.yaw) * KEEP, yaw: them.yaw };
}
