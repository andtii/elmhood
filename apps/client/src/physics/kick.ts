// A running player kicking a loose prop: the impulse to give it. Pure, so it is tested alone.
//
// The character controller already shoves dynamic bodies out of the way (with the player's
// mass); a kick adds a forward-and-up impulse on top, scaled by the prop's `kick` factor, so a
// ball flies ahead of a runner instead of being pushed along at walking pace.

export type Vec = { x: number; y: number; z: number };

/** Below this horizontal speed (m/s) touching a prop is a push, not a kick. */
export const KICK_MIN_SPEED = 1.2;
/** A prop is kicked at most this often by one player (s). */
export const KICK_COOLDOWN = 0.35;

/**
 * Impulse (N·s) for a prop of `mass` kg touched by a player moving at `v` (m/s, world), with
 * kick factor `factor`. Zero when too slow. The prop leaves at about 1.5× the player's speed,
 * a little upward, in the player's direction of travel.
 */
export function kickImpulse(v: Vec, mass: number, factor: number, out: Vec): Vec {
    const sp = Math.hypot(v.x, v.z);
    if (factor <= 0 || sp < KICK_MIN_SPEED) { out.x = 0; out.y = 0; out.z = 0; return out; }
    const dv = Math.min(sp, 9) * 1.5 * factor;     // m/s given to the prop
    out.x = (v.x / sp) * dv * mass;
    out.z = (v.z / sp) * dv * mass;
    out.y = Math.min(4, sp * 0.35) * factor * mass;
    return out;
}
