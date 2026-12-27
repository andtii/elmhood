// How a bicycle rides: speed, steering and leaning, one step at a time. Pure, tested. The body
// (physics/playerBody.ts) still does the moving: this says which way and how fast it wants to.

import { BIKE_CRUISE, wrapAngle } from '@elmhood/protocol';

export const RIDE = {
    cruise: BIKE_CRUISE, sprint: 13.5,   // m/s
    back: 1.2,               // m/s, on foot, pushing it backwards
    accel: 5.5, coast: 0.6, brake: 10, crash: 40, // m/s²
    grip: 11,                // m/s² sideways at most: wide turns at speed
    turn: 2.9,               // rad/s at most
    follow: 6.5,             // 1/s: how eagerly it turns to where you look
    ahead: 1.3,              // rad: how far from its own way you can look while it turns
    hill: 0.7,               // how much slower up a slope (per rad): one gets up any hill at a fair pace
    down: 0.4,               // how much faster down a slope at most (of its speed)
    roll: 0.9,               // how much of g it feels rolling down one with nobody pedalling
    lean: 0.62,              // rad at most
    round: 0,                // m: the tightest turn it can make (0: on the spot)
};
/** How something ridden or driven goes: a bicycle (RIDE), a car (taxi/car.ts). */
export type RideKind = typeof RIDE;

/** `stuck`: for how many ticks something has held it up. */
export type Ride = { v: number; yaw: number; rate: number; stuck: number };
/** `ahead` -1..1; `aim`: the yaw wanted; `slope`: how far the front is up (rad); `block`: the most
 *  speed forward what stands ahead allows; `hold`: how many times its grip the ground gives (a banked bend: more). */
export type RideInput = { ahead: number; aim: number; fast: boolean; brake: boolean; slope: number; block: number; hold?: number };

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const to = (v: number, want: number, by: number) => (v < want ? Math.min(want, v + by) : Math.max(want, v - by));

/** The aim, kept within what the bicycle can be looking at. */
export const boundAim = (aim: number, yaw: number, k: RideKind = RIDE) => yaw + clamp(wrapAngle(aim - yaw), -k.ahead, k.ahead);

export function stepRide(r: Ride, i: RideInput, dt: number, k: RideKind = RIDE) {
    const s = clamp(i.slope * k.hill, -k.down, 0.4);
    if (i.brake || (i.ahead < -0.1 && r.v > 0.05)) r.v = to(r.v, 0, k.brake * dt);
    else if (i.ahead < -0.1) r.v = to(r.v, -k.back * -i.ahead, k.accel * dt);
    else if (i.ahead > 0.05) {
        const want = (i.fast ? k.sprint : k.cruise) * Math.min(1, i.ahead) * (1 - s);
        // (from a run it keeps rolling rather than stops)
        r.v = r.v > want ? to(r.v, want, k.coast * 2 * dt) : to(r.v, want, k.accel * (r.v < 3 ? 1.6 : 1) * (1 - s * 0.5) * dt);
    } else {
        // rolling: a hill pulls it down, up to what one would pedal there at an easy pace
        const pull = r.v > 0.5 ? k.roll * 9.81 * Math.max(0, -Math.sin(i.slope)) - k.coast : 0;
        if (pull > 0) r.v = Math.max(r.v - k.coast * dt, Math.min(k.cruise * (1 - s), r.v + pull * dt));
        else r.v = to(r.v, 0, (k.coast + Math.max(0, s) * 3) * dt);
    }
    if (r.v > i.block) r.v = Math.max(i.block, r.v - k.crash * dt);
    const v = Math.abs(r.v), most = Math.min(k.turn, (k.grip * (i.hold ?? 1)) / Math.max(0.1, v), k.round ? v / k.round : 9);
    const want = clamp(wrapAngle(i.aim - r.yaw) * k.follow, -most, most);
    r.rate = to(r.rate, want, 14 * dt);
    r.yaw = wrapAngle(r.yaw + r.rate * dt);
}

/** What came of it: `got`, the speed forward the body ended with. */
export function blocked(r: Ride, got: number, dt: number) {
    const held = Math.abs(got) < Math.abs(r.v) - 0.3;
    r.stuck = held ? r.stuck + 1 : 0;
    if (r.stuck < 3) return;
    if (r.v > 0 && got < r.v - 0.3) r.v = Math.max(got, r.v - RIDE.crash * dt, 0);
    else if (r.v < 0 && got > r.v + 0.3) r.v = Math.min(0, got);
}

/** The speed forward the body `got` of the `v` wanted, for blocked(): up a hill (or a ramp, a bank: `up`) some of the way goes into
 *  climbing, and that is no crash, or it would lose its speed again every tick. */
export const headwayOf = (got: number, v: number, up: boolean) => (up && got > v * 0.55 ? v : got);
/** From this steep on (rad) it climbs. */
export const CLIMBS = 0.04;

/** How far it leans over (rotation.z: left is up from 0) turning at `rate` rad/s. */
export const leanOf = (v: number, rate: number) => clamp(Math.atan((v * rate) / 9.81), -RIDE.lean, RIDE.lean);
