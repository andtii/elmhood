// How the refuse truck empties a bin, in its home's turn at the back of it (REFUSE_EACH, packages/protocol/src/refuse.ts): it rolls to the
// lift, goes up and over, hangs there while it is shaken, comes down and rolls back, a little askew and its lid not quite
// shut. By how far into the turn it is alone, so everybody sees the same. Pure, tested in bins.test.ts.
import { REFUSE_EACH, TRUCK } from '@elmhood/protocol';

export type Stand = { x: number; y: number; z: number; yaw: number };
/** `tip`: how far over it is, round the upper edge towards the truck (radians); `lid`: what its lid does. */
export type BinPose = Stand & { tip: number; lid: 'shut' | 'open' | 'ajar' };

/** Into the turn (s): it is at the lift, up, let down again, on the ground. */
const THERE = 1.2, UP = 2.2, HELD = 3.2, DOWN = 4.1;
/** When it strikes the lift, and when it is shaken (s): what is heard. */
export const KNOCKS = [THERE, UP, UP + 0.45, DOWN] as const;
/** So far over it hangs, and so much higher than on the ground. */
const OVER = 2.25, HIGH = 0.45;
/** The upper edge it tips round, in the bin's own frame: how high, how far in front of its middle. */
export const EDGE = { y: 1, z: 0.36 } as const;

const ease = (s: number, from: number, to: number) => { const u = Math.max(0, Math.min(1, (s - from) / (to - from))); return u * u * (3 - 2 * u); };
const short = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** How it is left: turned a little, one way or the other by `chance` (0..1). */
export const leftAs = (at: Stand, chance: number): BinPose => ({ ...at, yaw: at.yaw + (chance < 0.5 ? -1 : 1) * (0.3 + 0.35 * chance), tip: 0, lid: 'ajar' });

/** The bin that stands `at` the road, `s` seconds into its turn; `side` -1 or 1: which of the lift's two places it hangs on. */
export function binAt(s: number, at: Stand, truck: Stand, side: number, chance: number): BinPose {
    const fx = -Math.sin(truck.yaw), fz = -Math.cos(truck.yaw), back = TRUCK / 2 + 0.42, left = leftAs(at, chance);
    const lift: Stand = { x: truck.x - fx * back - fz * side * 0.5, y: truck.y, z: truck.z - fz * back + fx * side * 0.5, yaw: truck.yaw + Math.PI };
    const away = s > (THERE + DOWN) / 2 ? left : at, u = s > (THERE + DOWN) / 2 ? 1 - ease(s, DOWN, REFUSE_EACH - 0.3) : ease(s, 0, THERE);
    const up = ease(s, THERE, UP) * (1 - ease(s, HELD, DOWN)), shake = s > UP && s < HELD ? 0.12 * Math.sin((s - UP) * 14) : 0;
    return {
        x: away.x + (lift.x - away.x) * u, z: away.z + (lift.z - away.z) * u, y: away.y + (lift.y - away.y) * u + HIGH * up,
        yaw: away.yaw + short(lift.yaw - away.yaw) * u, tip: OVER * up + shake, lid: up > 0.25 ? 'open' : s > HELD ? 'ajar' : 'shut',
    };
}
