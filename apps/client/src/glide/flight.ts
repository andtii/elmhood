// How a parachute and a pair of wings fly, one step at a time. Pure, tested. The player's body
// (physics/playerBody.ts) still does the moving, against the town's colliders: this says which way
// and how fast it wants to go. Made to be fun more than true: both glide far better than the real
// things would from 50 m.
//
// A parachute floats down slowly and steers gently: W pulls the front risers (faster, steeper), S
// the brakes (slow, for landing on a spot). Wings trade height for speed and speed for height: W
// dives, S pulls up, and too slow they stall and drop the nose.

export type Gear = 'chute' | 'wings';

export const CHUTE = {
    fall: 0.55,              // s of free fall before it opens
    opening: 1.1,            // s from the pull to a full canopy
    speed: 10, fast: 13.5, slow: 5,      // m/s forward: trim, front risers, brakes
    sink: 1.1, fastSink: 2.2, slowSink: 1.0, // m/s down
    turnSink: 1.3,           // more m/s down per rad/s of turn
    turn: 0.95,              // rad/s at most
    follow: 1.6,             // 1/s: how fast speed and sink settle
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
 *  0..1 how far it is out; `t`: s since leaving the roof. */
export type Flight = { gear: Gear; yaw: number; v: number; vy: number; path: number; rate: number; open: number; t: number };
/** `ahead` -1..1 (W up); `aim`: the yaw the player looks at, which it turns to; `pull`: open now. */
export type Stick = { ahead: number; aim: number; pull: boolean };

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const to = (v: number, want: number, by: number) => (v < want ? Math.min(want, v + by) : Math.max(want, v - by));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Leaving the roof with `gear` on, heading `yaw`, at world velocity (vx, vy, vz). */
export function takeOff(gear: Gear, yaw: number, vx: number, vy: number, vz: number): Flight {
    const fwd = -vx * Math.sin(yaw) - vz * Math.cos(yaw);
    const v = Math.max(0, fwd);
    return { gear, yaw, v, vy, path: gear === 'wings' ? Math.atan2(vy, Math.max(v, 1)) : 0, rate: 0, open: 0, t: 0 };
}

/** The aim kept within what it can turn to. */
export const boundAim = (aim: number, yaw: number) => yaw + clamp(wrap(aim - yaw), -AHEAD, AHEAD);

export function stepFlight(f: Flight, s: Stick, dt: number) {
    f.t += dt;
    const turnMost = f.gear === 'chute' ? CHUTE.turn : WINGS.turn;
    const want = clamp(wrap(s.aim - f.yaw) * 2, -turnMost, turnMost) * f.open;
    f.rate = to(f.rate, want, 3 * dt);
    f.yaw = wrap(f.yaw + f.rate * dt);
    if (f.gear === 'chute') stepChute(f, s, dt);
    else stepWings(f, s, dt);
}

function stepChute(f: Flight, s: Stick, dt: number) {
    if (f.open === 0 && (f.t >= CHUTE.fall || s.pull)) f.open = 0.001;
    if (f.open === 0) { // falling, the canopy still in its bag
        f.vy -= G * dt;
        f.v = to(f.v, 0, 0.5 * dt);
        return;
    }
    f.open = Math.min(1, f.open + dt / CHUTE.opening);
    const a = clamp(s.ahead, -1, 1);
    const speed = a > 0 ? lerp(CHUTE.speed, CHUTE.fast, a) : lerp(CHUTE.speed, CHUTE.slow, -a);
    const sink = (a > 0 ? lerp(CHUTE.sink, CHUTE.fastSink, a) : lerp(CHUTE.sink, CHUTE.slowSink, -a)) + Math.abs(f.rate) * CHUTE.turnSink;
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
