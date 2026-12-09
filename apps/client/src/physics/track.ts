// Velocity of something we only see as positions over time (another player's interpolated pose,
// an animal's scripted path): finite differences over real time, lightly smoothed. Pure.

export type Track = { x: number; z: number; vx: number; vz: number; t: number };

/** Faster than this between two samples is a teleport, not motion (m/s). */
export const TELEPORT_SPEED = 60;

/** Records position (x, z) at time `t` (ms) and updates the smoothed velocity. */
export function trackVelocity(k: Track, x: number, z: number, t: number): Track {
    const dt = (t - k.t) / 1000;
    if (dt > 1e-4) {
        const vx = (x - k.x) / dt, vz = (z - k.z) / dt;
        if (Math.hypot(vx, vz) > TELEPORT_SPEED || dt > 0.5) { k.vx = 0; k.vz = 0; }
        else { const a = Math.min(1, dt * 20); k.vx += (vx - k.vx) * a; k.vz += (vz - k.vz) * a; }
        k.x = x; k.z = z; k.t = t;
    }
    return k;
}
