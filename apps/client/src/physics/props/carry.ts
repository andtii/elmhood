// Picking up, carrying and throwing loose props: the rules, pure (no Rapier). hands.ts applies
// them to the world. Forward at yaw 0 is -z (rotation.y sense), like the player.
import type { PropKind } from './kinds.ts';

export const CARRY = {
    /** m: farthest a prop can be picked up from (horizontally, from the feet) */
    reach: 1.8,
    /** m: below or above the feet beyond which it is out of reach */
    low: -0.6, high: 2.2,
    /** where it is held: ahead of the feet and above them (m) */
    ahead: 0.75, height: 1.05,
    /** share of the distance to the hold point closed per tick, and the fastest it moves there */
    gain: 0.5, maxSpeed: 15,
    /** m from the hold point at which the grip is lost (stuck behind a wall or a fence) */
    slip: 2.5,
    /** rad added to the camera's pitch for a throw (a throw goes up a little), and its limits */
    lift: 0.3, minPitch: 0.05, maxPitch: 1.1,
};

/** What can be carried, and how fast it leaves the hand (m/s): a wheelie bin is pushed, not carried. */
export const THROW: Partial<Record<PropKind, number>> = { ball: 14, cone: 9, crate: 6 };

export const carriable = (k: PropKind) => THROW[k] !== undefined;

export type Near = { id: number; kind: PropKind; x: number; y: number; z: number };
type V3 = { x: number; y: number; z: number };

/**
 * The prop to pick up for a player with feet at `at` facing `yaw`: the nearest carriable one
 * within reach among `list[0..n)`, preferring what is in front (behind you only when very
 * close). -1 if none.
 */
export function pickTarget(at: V3, yaw: number, list: readonly Near[], n = list.length): number {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let best = -1, score = Infinity;
    for (let i = 0; i < n; i++) {
        const p = list[i];
        if (!carriable(p.kind)) continue;
        const dy = p.y - at.y;
        if (dy < CARRY.low || dy > CARRY.high) continue;
        const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz);
        if (d > CARRY.reach) continue;
        const front = d > 1e-3 ? (dx * fx + dz * fz) / d : 1; // 1 ahead, -1 behind
        if (front < -0.2 && d > 0.8) continue;
        const s = d - front * 0.6;
        if (s < score) { score = s; best = p.id; }
    }
    return best;
}

/** Where a carried prop goes: in front of the chest. */
export function holdPoint(at: V3, yaw: number, out: V3): V3 {
    out.x = at.x - Math.sin(yaw) * CARRY.ahead;
    out.y = at.y + CARRY.height;
    out.z = at.z - Math.cos(yaw) * CARRY.ahead;
    return out;
}

/** Velocity that takes a carried prop at `pos` toward `target` this tick (capped). */
export function carryVelocity(pos: V3, target: V3, dt: number, out: V3): V3 {
    const k = CARRY.gain / dt;
    out.x = (target.x - pos.x) * k; out.y = (target.y - pos.y) * k; out.z = (target.z - pos.z) * k;
    const s = Math.hypot(out.x, out.y, out.z);
    if (s > CARRY.maxSpeed) { const f = CARRY.maxSpeed / s; out.x *= f; out.y *= f; out.z *= f; }
    return out;
}

/** Lost the grip: too far from where it should be. */
export const slipped = (pos: V3, target: V3) => Math.hypot(pos.x - target.x, pos.y - target.y, pos.z - target.z) > CARRY.slip;

/**
 * Velocity of a thrown prop: its kind's throw speed along the facing, `pitch` (the camera's,
 * radians, up positive) plus a little lift, and the thrower's own velocity on top.
 */
export function throwVelocity(kind: PropKind, yaw: number, pitch: number, thrower: V3, out: V3): V3 {
    const sp = THROW[kind] ?? 0;
    const a = Math.max(CARRY.minPitch, Math.min(CARRY.maxPitch, pitch + CARRY.lift));
    const h = Math.cos(a) * sp;
    out.x = -Math.sin(yaw) * h + thrower.x;
    out.y = Math.sin(a) * sp + Math.max(0, thrower.y);
    out.z = -Math.cos(yaw) * h + thrower.z;
    return out;
}
