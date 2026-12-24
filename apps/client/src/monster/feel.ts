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
