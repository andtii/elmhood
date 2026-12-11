// One tick on a bicycle: what it does (ride.ts), and the player's own body moving so.
import type { PlayerBody } from '../physics/playerBody.ts';
import { headway } from './headway.ts';
import { blocked, stepRide, type Ride } from './ride.ts';

export type Pedals = { ahead: number; aim: number; fast: boolean; brake: boolean };
const want = { x: 0, z: 0, jump: false };

/** `tip`: how far up its front is (rad). Turns `r.yaw` along with what it stands on too. */
export function cycleTick(r: Ride, b: PlayerBody, i: Pedals, tip: number, dt: number) {
    const c = b.curr;
    stepRide(r, { ...i, slope: tip, block: headway(c.x, c.y, c.z, r.yaw, tip, r.v) }, dt);
    const sn = -Math.sin(r.yaw), cs = -Math.cos(r.yaw);
    // (it has its own momentum: the motor's, made for feet, would blur it)
    if (b.motor.grounded) { b.motor.vx = sn * r.v; b.motor.vz = cs * r.v; }
    want.x = sn * r.v; want.z = cs * r.v;
    b.step(dt, want);
    blocked(r, b.motor.vx * sn + b.motor.vz * cs, dt);
    r.yaw += b.turned;
}
