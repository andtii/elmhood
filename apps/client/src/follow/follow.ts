// Following another player (Follow.tsx, state.ts): whom one may follow, and how to walk after them
// (pure, tested in follow.test.ts). One walks with one's own body, so walls, water and houses stop
// one as they stop anybody; only after a friend who gets far ahead (a bus, a train, the map) does
// one jump to their side, by the map's rules.
import { wrapAngle } from '@elmhood/protocol';
import { yawTo } from '../games/hub.ts';

export type Spot = { x: number; y: number; z: number };
export type Other = Spot & { id: number; name: string };

/** One may follow somebody this near (m). */
export const NEAR = 4;
/** Walking after them, one stops this far behind (m), and starts again a little further. */
export const KEEP = 2.2, GO = 3;
/** Beyond this (m) one runs. */
export const RUN_AT = 7;
/** Beyond this (m), or this much higher or lower (on a train, up a floor), one can't walk after them. */
export const FAR = 30, FAR_UP = 4;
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

export type Step = { yaw: number; ahead: number; run: boolean; far: boolean; walking: boolean };
/** One step after `them`: which way to face, how hard to push ahead (0..1), whether to run, and
 *  whether they are too far to walk after (`far`). `walking`: whether one was walking after them last
 *  step (so one doesn't start and stop at the same distance). */
export function followStep(me: Spot, yaw: number, them: Spot, dt: number, walking: boolean): Step {
    const d = Math.hypot(them.x - me.x, them.z - me.z);
    if (d > FAR || Math.abs(them.y - me.y) > FAR_UP) return { yaw, ahead: 0, run: false, far: true, walking: false };
    const go = walking ? d > KEEP : d > GO;
    if (!go) return { yaw, ahead: 0, run: false, far: false, walking: false };
    const off = wrapAngle(yawTo(me.x, me.z, them.x, them.z) - yaw), turn = Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
    // mostly turn on the spot first when they are behind
    const ahead = Math.abs(off) > 1.2 ? 0.2 : 1;
    return { yaw: yaw + turn, ahead, run: d > RUN_AT, far: false, walking: true };
}

/** A jump that leaves one too far again this soon (ms: still on the wrong floor, or a bus that drove
 *  off) means one can't follow them there. */
export const AGAIN_MS = 10_000;
/** What the rest of the game says about following them now; `sinceJump`: ms since one last jumped
 *  after them (Infinity: not yet). */
export type Gate = { friend: boolean; blocked: boolean; busy: boolean; jumpWait: number; sinceJump: number };
/** Whether one may start following (the button shows): not someone one blocked, not during a game. */
export const canFollow = (g: Gate) => !g.blocked && !g.busy;
/** What to do this step: walk on (`go`), stop (blocked, in a game, a stranger too far off: one jumps
 *  only after friends, or a friend a jump doesn't reach: up a tower, in a balloon, on a bus), wait for
 *  the map's one jump a second, or jump to their side. */
export function gate(far: boolean, g: Gate): 'go' | 'jump' | 'wait' | 'blocked' | 'busy' | 'far' | 'unreachable' {
    if (g.blocked) return 'blocked';
    if (g.busy) return 'busy';
    if (!far) return 'go';
    if (!g.friend) return 'far';
    if (g.sinceJump < AGAIN_MS) return 'unreachable';
    return g.jumpWait > 0 ? 'wait' : 'jump';
}
