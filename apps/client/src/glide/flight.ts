// How a parachute and a pair of wings fly, one step at a time. Pure, tested. The player's body
// (physics/playerBody.ts) still does the moving, against the town's colliders: this says which way
// and how fast it wants to go. Made to be fun more than true: both glide far better than the real
// things would from 50 m.
//
// A parachute floats down slowly and steers gently: W pulls the front risers (faster, steeper), S
// the brakes (slow, for landing on a spot). Wings trade height for speed and speed for height: W
// dives, S pulls up, and too slow they stall and drop the nose.
import { wrapAngle } from '@elmhood/protocol';

export type Gear = 'chute' | 'wings';

export const CHUTE = {
    fall: 0.55,              // s of free fall before it opens
    opening: 1.1,            // s from the pull to a full canopy
    speed: 10, fast: 13.5, slow: 5,      // m/s forward: trim, front risers, brakes
    sink: 1.1, fastSink: 2.2, slowSink: 1.0, // m/s down
    turnSink: 1.3,           // more m/s down per rad/s of turn
    turn: 0.95,              // rad/s at most
    follow: 1.6,             // 1/s: how fast speed and sink settle
    high: 70, more: 0.03,    // over so many metres it sinks faster, by so much (m/s) for every metre: from the plane it would hang for minutes
};

/** Falling free from the jump plane, belly down: how fast (m/s) as one is, with W and with S, how fast ahead, and the turn. */
export const FALL = {
    drop: 50, fast: 57, slow: 44,
    speed: 5, ahead: 14,     // m/s forward: as one is, with W
    turn: 1.4,               // rad/s at most
    settle: 0.35,            // 1/s: how fast the plane's own speed goes
    pull: 1,                 // s before it can be opened: clear of the plane
    opens: 200,              // m over what is below: there it opens by itself, always
};

export const WINGS = {
    opening: 0.45,           // s to spread them
    best: 25,                // m/s: the speed of the flattest glide
    ratio: 9,                // forward for every metre down there
    dive: -0.7, climb: 0.45, // rad: the path W and S aim for
    stall: 12,               // m/s: below this the nose drops
    top: 46,                 // m/s at most
    turn: 1.3,               // rad/s at most
    pitch: 1.5,              // rad/s: how fast the path follows the stick
};

const G = 9.81;
/** Wings' drag for a speed: at `best` it holds the glide of `ratio`. */
const DRAG = (G * Math.sin(Math.atan(1 / WINGS.ratio))) / (WINGS.best * WINGS.best);
/** The path that glides flattest. */
export const TRIM = -Math.atan(1 / WINGS.ratio);
/** How far from the heading the player may look and so turn towards (rad). */
export const AHEAD = 1.2;

/** `v`: speed forward (chute) or along the path (wings); `vy`: up (chute, and the fall before it
 *  opens); `path`: wings' angle up from level (rad); `rate`: turning (rad/s, yaw sense); `open`:
 *  0..1 how far it is out; `t`: s since leaving the roof; `free`: from the plane, high up: a fall that lasts. */
export type Flight = { gear: Gear; yaw: number; v: number; vy: number; path: number; rate: number; open: number; t: number; free: boolean };
/** `ahead` -1..1 (W up); `aim`: the yaw the player looks at, which it turns to; `pull`: open now; `over`: how high over the ground or the water (m). */
export type Stick = { ahead: number; aim: number; pull: boolean; over?: number };

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const to = (v: number, want: number, by: number) => (v < want ? Math.min(want, v + by) : Math.max(want, v - by));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Leaving the roof (`free`: the plane) with `gear` on, heading `yaw`, at world velocity (vx, vy, vz). */
export function takeOff(gear: Gear, yaw: number, vx: number, vy: number, vz: number, free = false): Flight {
    const fwd = -vx * Math.sin(yaw) - vz * Math.cos(yaw);
    const v = Math.max(0, fwd);
    return { gear, yaw, v, vy, path: gear === 'wings' ? Math.atan2(vy, Math.max(v, 1)) : 0, rate: 0, open: 0, t: 0, free };
}

/** The aim kept within what it can turn to. */
export const boundAim = (aim: number, yaw: number) => yaw + clamp(wrapAngle(aim - yaw), -AHEAD, AHEAD);

export function stepFlight(f: Flight, s: Stick, dt: number) {
    f.t += dt;
    const falls = falling(f), turnMost = falls ? FALL.turn : f.gear === 'chute' ? CHUTE.turn : WINGS.turn;
    const want = clamp(wrapAngle(s.aim - f.yaw) * 2, -turnMost, turnMost) * (falls ? 1 : f.open);
    f.rate = to(f.rate, want, 3 * dt);
    f.yaw = wrapAngle(f.yaw + f.rate * dt);
    if (f.gear === 'chute') stepChute(f, s, dt);
    else stepWings(f, s, dt);
}

/** Falling free from the plane, the parachute not out yet. */
export const falling = (f: Flight) => f.free && f.open === 0;

function stepChute(f: Flight, s: Stick, dt: number) {
    const over = s.over ?? 0;
    if (f.open === 0 && (f.free ? over < FALL.opens || (s.pull && f.t > FALL.pull) : f.t >= CHUTE.fall || s.pull)) f.open = 0.001;
    if (falling(f)) { // on the air: it holds one up at the fall's own speed
        const a = clamp(s.ahead, -1, 1), top = a > 0 ? lerp(FALL.drop, FALL.fast, a) : lerp(FALL.drop, FALL.slow, -a);
        f.vy += (-G + (G * f.vy * Math.abs(f.vy)) / -(top * top)) * dt;
        f.v += (lerp(FALL.speed, FALL.ahead, Math.max(0, a)) - f.v) * (1 - Math.exp(-FALL.settle * dt));
        return;
    }
    if (f.open === 0) { // falling, the canopy still in its bag
        f.vy -= G * dt;
        f.v = to(f.v, 0, 0.5 * dt);
        return;
    }
    f.open = Math.min(1, f.open + dt / CHUTE.opening);
    const a = clamp(s.ahead, -1, 1);
    const speed = a > 0 ? lerp(CHUTE.speed, CHUTE.fast, a) : lerp(CHUTE.speed, CHUTE.slow, -a);
    const sink = (a > 0 ? lerp(CHUTE.sink, CHUTE.fastSink, a) : lerp(CHUTE.sink, CHUTE.slowSink, -a)) + Math.abs(f.rate) * CHUTE.turnSink
        + Math.max(0, over - CHUTE.high) * CHUTE.more;
    // the canopy catches the air hard as it fills: most of the fall's speed goes at once
    const k = 1 - Math.exp(-(CHUTE.follow + 6 * f.open * (1 - f.open) + 2 * f.open) * dt);
    f.vy += (-sink - f.vy) * k;
    f.v += (speed - f.v) * (1 - Math.exp(-CHUTE.follow * f.open * dt));
}

function stepWings(f: Flight, s: Stick, dt: number) {
    f.open = Math.min(1, f.open + dt / WINGS.opening);
    const a = clamp(s.ahead, -1, 1);
    let aim = a > 0 ? lerp(TRIM, WINGS.dive, a) : lerp(TRIM, WINGS.climb, -a);
    // too slow: the nose drops whatever the stick says
    if (f.v < WINGS.stall) aim = Math.min(aim, lerp(-0.9, TRIM, f.v / WINGS.stall));
    // spread, it flies: before that it falls
    const lift = f.open;
    f.path = to(f.path, lerp(Math.atan2(f.vy, Math.max(f.v, 1)), aim, lift), WINGS.pitch * dt * (0.4 + lift));
    const turnDrag = 1 + Math.abs(f.rate) * 0.35;
    f.v += (-G * Math.sin(f.path) - DRAG * turnDrag * f.v * f.v) * dt;
    f.v = clamp(f.v, 2, WINGS.top);
    f.vy = f.v * Math.sin(f.path);
}

/** World velocity (m/s) of the flight now. */
export function velocity(f: Flight, out: { x: number; y: number; z: number }) {
    const h = f.gear === 'wings' ? f.v * Math.cos(f.path) : f.v;
    out.x = -Math.sin(f.yaw) * h;
    out.z = -Math.cos(f.yaw) * h;
    out.y = f.vy;
    return out;
}

/** How far it banks into a turn (rad: positive turning left, the left side down). */
export const bankOf = (f: Flight) => clamp(Math.atan((f.v * f.rate) / G), -0.7, 0.7);

/** Low over deep water the wind takes a parachute towards land: so much height (m over the water) is worth so many metres to `land`. */
const WORTH = 4, NEAR = 45;
/** Adds that wind to `v` (m/s), for somebody `over` m over the water, `dx`, `dz` from the last land they were over, sinking at `sink`. */
export function toLand(v: { x: number; z: number }, dx: number, dz: number, over: number, sink: number) {
    const d = Math.hypot(dx, dz), far = d - NEAR - over * WORTH;
    if (far <= 0) return;
    const ux = dx / d, uz = dz / d, away = v.x * ux + v.z * uz, back = WORTH * Math.max(0, sink) * Math.min(1, (d - NEAR) / 20) + Math.min(6, far * 0.3);
    if (away > -back) { v.x -= ux * (away + back); v.z -= uz * (away + back); }
}
