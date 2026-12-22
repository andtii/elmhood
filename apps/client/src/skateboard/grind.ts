// Grinding: catching a rail or a ledge from the air, sliding along it while the balance holds, and
// coming off it. Pure, tested.
import { BOARDS, type BoardKind } from './kinds.ts';
import { stepBalance } from './balance.ts';
import { alongRail, railLength, type Grindable } from './park.ts';

/** How near (m, across) the board must come down to a rail to catch it, and how far above its top. */
export const SNAP = 0.75, ABOVE = 0.35, BELOW = 0.2;
/** Within this of the rail's way it is a 50-50; up to WIDE a boardslide; more and one goes over it. */
export const STRAIGHT = (35 * Math.PI) / 180, WIDE = (70 * Math.PI) / 180;
/** The slowest one catches a rail at (m/s along it). */
export const SLOWEST = 1.2;

export type Grind = {
    rail: Grindable;
    /** how far along (0..1), which way (+1: from a to b), the speed along it (m/s) */
    t: number; dir: 1 | -1; v: number;
    /** across it (a boardslide) or along it */
    slide: boolean;
    /** -1..1: past either and one falls off; the time on it (s), and a seed for its wobble */
    balance: number; time: number; seed: number;
};

/**
 * A rail to land on, coming down at (x, y, z) from height `prevY`, moving (vx, vz) horizontally,
 * vertical `vy`: the grind it starts, or null. Longboards catch ledges only.
 */
export function catchRail(kind: BoardKind, rails: readonly Grindable[], x: number, y: number, z: number, prevY: number, vx: number, vy: number, vz: number): Grind | null {
    if (vy > 0.5) return null;
    const sp = Math.hypot(vx, vz);
    if (sp < SLOWEST) return null;
    let best: Grind | null = null, bestD = SNAP;
    for (const g of rails) {
        if (!g.ledge && !BOARDS[kind].rails) continue;
        const a = alongRail(g, x, z);
        if (a.d > bestD || a.t <= 0 || a.t >= 1) continue;
        // coming down onto its top: above it a moment ago, not far below it now
        if (prevY < a.y - 0.05 || y > a.y + ABOVE || y < a.y - BELOW) continue;
        const l = railLength(g), rx = (g.bx - g.ax) / l, rz = (g.bz - g.az) / l;
        const along = (vx * rx + vz * rz) / sp;
        const angle = Math.acos(Math.min(1, Math.abs(along)));
        if (angle > WIDE) continue;
        const v = Math.abs(vx * rx + vz * rz);
        if (v < SLOWEST * 0.8) continue;
        bestD = a.d;
        best = { rail: g, t: a.t, dir: along >= 0 ? 1 : -1, v: Math.max(v, sp * 0.83, SLOWEST), slide: angle > STRAIGHT, balance: 0, time: 0, seed: (Math.abs(x * 7.13 + z * 3.71) % 6.28) };
    }
    return best;
}

/** One step on the rail: `steer` -1..1 holds the balance. What came of it. */
export function stepGrind(kind: BoardKind, g: Grind, steer: number, dt: number, gravity = 9.81): 'on' | 'end' | 'fall' | 'stall' {
    const r = g.rail, l = railLength(r), l3 = Math.hypot(l, r.by - r.ay) || 1;
    // down a handrail it gets faster; a ledge's wax holds a slide less than steel
    const down = ((r.ay - r.by) / l3) * g.dir;
    const friction = (g.slide ? 1.3 : 0.5) + (r.ledge ? 0.4 : 0);
    g.v += (gravity * 0.6 * down - friction) * dt;
    if (!stepBalance(g, kind, steer, dt)) return 'fall';
    if (g.v < 0.4) return 'stall';
    g.t += (g.dir * g.v * dt) / l;
    if (g.t <= 0 || g.t >= 1) { g.t = Math.max(0, Math.min(1, g.t)); return 'end'; }
    return 'on';
}

/** Where on the rail one stands: world x, the top's y, z, and the rail's yaw the way one goes. */
export function onRail(g: Grind): { x: number; y: number; z: number; yaw: number } {
    const r = g.rail;
    const x = r.ax + (r.bx - r.ax) * g.t, z = r.az + (r.bz - r.az) * g.t, y = r.ay + (r.by - r.ay) * g.t;
    const dx = (r.bx - r.ax) * g.dir, dz = (r.bz - r.az) * g.dir;
    return { x, y, z, yaw: Math.atan2(-dx, -dz) };
}

/** Approach chooses the contact. Straight with no lean is always a 50-50. */
export function railTrick(kind: BoardKind, g: Grind, steer: number) {
    if (BOARDS[kind].bars || kind === 'long') return g.slide ? 'slide' : 'grind';
    if (g.slide) return steer < -.35 ? 'nose' : steer > .35 ? 'tail' : 'slide';
    return steer < -.35 ? 'crook' : steer > .35 ? 'five' : 'grind';
}

export function onSteel(anim: string) {
    return anim === 'sb-slide' || anim === 'sb-tail' || anim === 'sb-nose' || anim === 'sb-grind' || anim === 'sb-five' || anim === 'sb-crook';
}
