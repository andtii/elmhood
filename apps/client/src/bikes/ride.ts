// How a bicycle rides: speed, steering and leaning, one step at a time. Pure, tested. The body
// (physics/playerBody.ts) still does the moving: this says which way and how fast it wants to.

import { BIKE_CRUISE } from '@elmhood/protocol';

export const RIDE = {
    cruise: BIKE_CRUISE, sprint: 11,   // m/s
    back: 1.2,               // m/s, on foot, pushing it backwards
    accel: 3.2, coast: 0.9, brake: 8, crash: 40, // m/s²
    grip: 5,                 // m/s² sideways at most: wide turns at speed
    turn: 2.4,               // rad/s at most
    follow: 5,               // 1/s: how eagerly it turns to where you look
    ahead: 1.3,              // rad: how far from its own way you can look while it turns
    hill: 2.2,               // how much slower up a slope (per rad)
    lean: 0.42,              // rad at most
};

/** `stuck`: for how many ticks something has held it up. */
export type Ride = { v: number; yaw: number; rate: number; stuck: number };
/** `ahead` -1..1; `aim`: the yaw wanted; `slope`: how far the front is up (rad); `block`: the most
 *  speed forward what stands ahead allows. */
export type RideInput = { ahead: number; aim: number; fast: boolean; brake: boolean; slope: number; block: number };

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const to = (v: number, want: number, by: number) => (v < want ? Math.min(want, v + by) : Math.max(want, v - by));

/** The aim, kept within what the bicycle can be looking at. */
export const boundAim = (aim: number, yaw: number) => yaw + clamp(wrap(aim - yaw), -RIDE.ahead, RIDE.ahead);

export function stepRide(r: Ride, i: RideInput, dt: number) {
    const s = clamp(i.slope * RIDE.hill, -0.3, 0.6);
    if (i.brake || (i.ahead < -0.1 && r.v > 0.05)) r.v = to(r.v, 0, RIDE.brake * dt);
    else if (i.ahead < -0.1) r.v = to(r.v, -RIDE.back * -i.ahead, RIDE.accel * dt);
    else if (i.ahead > 0.05) {
        const want = (i.fast ? RIDE.sprint : RIDE.cruise) * Math.min(1, i.ahead) * (1 - s);
        // (from a run it keeps rolling rather than stops)
        r.v = r.v > want ? to(r.v, want, RIDE.coast * 2 * dt) : to(r.v, want, RIDE.accel * (r.v < 3 ? 1.6 : 1) * (1 - s * 0.6) * dt);
    } else r.v = to(r.v, 0, (RIDE.coast + Math.max(0, s) * 3) * dt);
    if (r.v > i.block) r.v = Math.max(i.block, r.v - RIDE.crash * dt);
    const most = Math.min(RIDE.turn, RIDE.grip / Math.max(0.1, Math.abs(r.v)));
    const want = clamp(wrap(i.aim - r.yaw) * RIDE.follow, -most, most);
    r.rate = to(r.rate, want, 14 * dt);
    r.yaw = wrap(r.yaw + r.rate * dt);
}

/** What came of it: `got`, the speed forward the body ended with. */
export function blocked(r: Ride, got: number, dt: number) {
    const held = Math.abs(got) < Math.abs(r.v) - 0.3;
    r.stuck = held ? r.stuck + 1 : 0;
    if (r.stuck < 3) return;
    if (r.v > 0 && got < r.v - 0.3) r.v = Math.max(got, r.v - RIDE.crash * dt, 0);
    else if (r.v < 0 && got > r.v + 0.3) r.v = Math.min(0, got);
}

/** How far it leans over (rotation.z: left is up from 0) turning at `rate` rad/s. */
export const leanOf = (v: number, rate: number) => clamp(Math.atan((v * rate) / 9.81), -RIDE.lean, RIDE.lean);
