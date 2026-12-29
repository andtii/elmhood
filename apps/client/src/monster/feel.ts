// How one's own monster truck feels as it is drawn: the springs after a landing, a lean in a bend.
// Set by player/Player.tsx from car.ts each frame, read by Trucks.tsx. Pure but for its state, tested.

/** `dip`: how far the body is down on its springs (m), `v` how fast it goes down; `lean` (rad). */
export const truckFeel = { dip: 0, v: 0, lean: 0 };
/** The springs' stiffness (1/s²), critically damped. */
const K = 36, C = 2 * Math.sqrt(K);

/** A frame: a landing at `hit` m/s down pushes the body down, and it comes back up; a bend (`turnRate` rad/s at
 *  `speed` m/s) leans it outwards a little. */
export function feel(dt: number, hit: number, turnRate: number, speed: number) {
    if (hit > 0) truckFeel.v = Math.max(truckFeel.v, Math.min(2.5, hit * 0.35));
    truckFeel.v += (-K * truckFeel.dip - C * truckFeel.v) * dt;
    truckFeel.dip = Math.max(-0.1, Math.min(0.45, truckFeel.dip + truckFeel.v * dt));
    const lean = Math.max(-0.08, Math.min(0.08, turnRate * speed * 0.01));
    truckFeel.lean += (lean - truckFeel.lean) * Math.min(1, dt * 5);
}

/** How a truck is drawn from how it moves, one's own and others': its speed and heading as last seen, how its nose goes up (rad) as it gathers speed (down as it brakes), its front wheels' turn (rad). */
export type Drawn = { v: number; yaw: number; squat: number; steer: number };
/** Between the axles (m). */
const AXLES = 3.5;
/** A frame: now at `v` m/s with `yaw`, turned by `turn` rad since the last. */
export function drawnFeel(d: Drawn, dt: number, v: number, turn: number, yaw: number) {
    if (dt <= 0) return;
    const push = (Math.abs(v) - Math.abs(d.v)) / dt * (v < 0 ? -1 : 1);
    d.squat += (Math.max(-0.06, Math.min(0.06, push * 0.009)) - d.squat) * Math.min(1, dt * 5);
    // (with both axles steering it turns about its middle; standing still says nothing of the wheels)
    const want = Math.abs(v) > 0.6 ? Math.max(-0.5, Math.min(0.5, Math.atan(AXLES * 0.65 * turn / dt / v))) : d.steer;
    d.steer += (want - d.steer) * Math.min(1, dt * 8);
    d.v = v; d.yaw = yaw;
}
