// Bumping into people (and later animals). Other players move by their own client's input, so
// this client can't move them: each client only moves its own player, and gives way to the
// others. Pure (no Rapier): upright capsules seen from above as circles, with a height range.
//
//   - you can't walk into someone: your speed toward them tapers to nothing at CROWD.soft deep
//     (you slide round them, or follow them if they walk away);
//   - an overlap pushes you out softly (stiffness × depth, capped), as a displacement only;
//   - someone moving into you shoves you: you get part of their speed toward you as momentum,
//     capped (a sprinter knocks you a step aside, never launches you), never upward.
//
// Each client does this for its own player, so a runner who bumps into a standing player is
// stopped on their own screen and, a moment later on the other's, shoves that player along.
import type { MotorState } from './motor.ts';

/** Another body: feet at (x, y, z), velocity (vx, vz) in m/s, radius and height in m. */
export type Mover = { x: number; y: number; z: number; vx: number; vz: number; r: number; h: number };

export const CROWD = {
    /** m of overlap allowed before your velocity toward the other is lost */
    soft: 0.1,
    /** 1/s: push-out speed per metre of overlap */
    stiffness: 18,
    /** m/s: fastest push-out */
    maxPush: 4,
    /** share of the other's speed toward you that becomes your speed away from them */
    knock: 0.6,
    /** m/s: hardest shove */
    maxKnock: 3,
    /** m/s: slower than this toward you is leaning, not a shove */
    minClosing: 0.8,
};

export type CrowdOut = { px: number; pz: number; touching: number };

/**
 * One tick for the player with feet at `me`, radius `r`, height `h` and motor state `s` (whose
 * horizontal velocity this adjusts) among `movers[0..n)`. `frameV*`: the velocity of the ground
 * the player stands on (a train): motor velocities are relative to it, movers' are not. Writes
 * the push-out displacement for this tick (to add to the move) and how many it touches.
 */
export function crowd(s: MotorState, me: { x: number; y: number; z: number }, r: number, h: number,
    movers: readonly Mover[], n: number, dt: number, out: CrowdOut, frameVx = 0, frameVz = 0): CrowdOut {
    out.px = 0; out.pz = 0; out.touching = 0;
    for (let i = 0; i < n; i++) {
        const m = movers[i];
        if (me.y >= m.y + m.h || m.y >= me.y + h) continue; // one is above the other
        let ax = me.x - m.x, az = me.z - m.z;
        const d = Math.hypot(ax, az), R = r + m.r;
        if (d >= R) continue;
        if (d > 1e-4) { ax /= d; az /= d; }
        else { // right on top: step out to the side of their motion, or east
            const mv = Math.hypot(m.vx, m.vz);
            if (mv > 1e-3) { ax = m.vz / mv; az = -m.vx / mv; } else { ax = 1; az = 0; }
        }
        out.touching++;
        const p = R - d;
        const push = Math.min(CROWD.maxPush, CROWD.stiffness * p) * dt;
        out.px += ax * push; out.pz += az * push;
        // velocities along the line from them to you (positive: away from them)
        const va = s.vx * ax + s.vz * az, ma = (m.vx - frameVx) * ax + (m.vz - frameVz) * az;
        let want = va;
        // can't push into them: toward them only as fast as they move away from you, plus a
        // little while not yet CROWD.soft deep (slowing to nothing there, so you stop smoothly)
        const approach = Math.max(0, CROWD.stiffness * (CROWD.soft - p)) + Math.max(0, -ma);
        if (va < -approach) want = -approach;
        // they come at you: shoved away with part of their speed
        if (ma > CROWD.minClosing) want = Math.max(want, Math.min(CROWD.maxKnock, ma * CROWD.knock));
        if (want !== va) { s.vx += ax * (want - va); s.vz += az * (want - va); }
    }
    return out;
}
