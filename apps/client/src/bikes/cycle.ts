// One tick on a bicycle: what it does (ride.ts), and the player's own body moving so.
import type { PlayerBody } from '../physics/playerBody.ts';
import { headway } from './headway.ts';
import { blocked, CLIMBS, headwayOf, stepRide, type Ride } from './ride.ts';
import { holdAt, lipAhead, onJump } from '../mtb/trails.ts';

export type Pedals = { ahead: number; aim: number; fast: boolean; brake: boolean };
const want = { x: 0, z: 0, jump: false };
/** Off a kicker's lip: up at this much of its speed, this much (m/s) at most; only when faster than this. */
const OFF = 0.42, OFF_MOST = 4.6, OFF_FROM = 4;

/** `tip`: how far up its front is (rad). Turns `r.yaw` along with what it stands on too. */
export function cycleTick(r: Ride, b: PlayerBody, i: Pedals, tip: number, dt: number) {
    const c = b.curr;
    // (a kicker's face, or a banked bend, is no wall: one rides up it)
    const lip = lipAhead(c.x, c.z, r.yaw), hold = holdAt(c.x, c.z) || 1, ramp = hold > 1.5 || onJump(c.x, c.z);
    stepRide(r, { ...i, slope: tip, hold, block: ramp ? 99 : headway(c.x, c.y, c.z, r.yaw, tip, r.v) }, dt);
    const sn = -Math.sin(r.yaw), cs = -Math.cos(r.yaw);
    // (it has its own momentum: the motor's, made for feet, would blur it)
    if (b.motor.grounded) { b.motor.vx = sn * r.v; b.motor.vz = cs * r.v; }
    // the front wheel is over the lip half a metre before the rider: up from there
    if (b.motor.grounded && r.v > OFF_FROM && lip <= 0.5 + r.v * dt) b.motor.vy = Math.min(OFF_MOST, r.v * OFF);
    want.x = sn * r.v; want.z = cs * r.v;
    b.step(dt, want);
    const got = b.motor.vx * sn + b.motor.vz * cs;
    blocked(r, headwayOf(got, r.v, ramp || tip > CLIMBS), dt);
    r.yaw += b.turned;
}
