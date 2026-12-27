// How a board rolls on the ground: pushing, coasting, braking, carving, hills and what is underfoot.
// One step at a time, pure, tested. The body (physics/playerBody.ts) still does the moving: this
// says which way and how fast it wants to, as bikes/ride.ts does for a bicycle.
import { wrapAngle } from '@elmhood/protocol';
import { BOARDS, type BoardKind } from './kinds.ts';

/** `stuck`: for how many ticks something has held it up; `push`: 0..1 how far into a kick. */
export type Roll = { v: number; yaw: number; rate: number; stuck: number; push: number; pushing: boolean; /** up to speed: rolls until it has lost some of it */ rolls: boolean };
/** What underfoot does to a wheel: `top` × the speed one gets, `drag` m/s² more lost. */
export type Grip = { top: number; drag: number; /** how many times its grip in a bend (a banked one) */ hold?: number };

/** `ahead` -1..1; `aim` the yaw wanted; `slope` how far the front is up (rad); `grip` underfoot;
 *  `draft` behind another rider; `block` the most speed forward what stands ahead allows. */
export type RollInput = { ahead: number; aim: number; fast: boolean; slope: number; grip: Grip; draft: boolean; block: number };

/** What each surface does to each kind (surfaces as ambience/town.ts names them, and the park's own). */
export function gripOf(kind: BoardKind, surface: string): Grip {
    const kick = kind === 'kick', long = kind === 'long';
    // a BMX's knobbly tyres take dirt, gravel and grass; deep snow slows it
    if (kind === 'bmx') return surface === 'park' || surface === 'asphalt' ? { top: 1, drag: 0 } : surface === 'stone' || surface === 'gravel' ? { top: 0.95, drag: 0.3 } : surface === 'snow' ? { top: 0.6, drag: 1.2 } : { top: 0.9, drag: 0.5 };
    switch (surface) {
        case 'park': return { top: 1.1, drag: 0 };
        case 'asphalt': return { top: 1, drag: 0 };
        case 'stone': return { top: kick || long ? 0.96 : 0.92, drag: 0.25 };
        case 'gravel': return { top: kick ? 0.95 : 0.86, drag: kick ? 0.25 : 0.45 };
        default: return { top: 0.74, drag: 0.85 };    // grass, forest, snow
    }
}

/** How far one may look away from the board's way while it turns (rad). */
export const AHEAD = 1.2;
const FOLLOW = 4.5;
/** g, for hills; how much of it a board feels (it rolls well). */
const G = 9.81, HILL = 0.75;
const CRASH = 40;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const to = (v: number, want: number, by: number) => (v < want ? Math.min(want, v + by) : Math.max(want, v - by));

export const newRoll = (yaw: number, v = 0): Roll => ({ v, yaw, rate: 0, stuck: 0, push: 0, pushing: false, rolls: false });
export const boundAim = (aim: number, yaw: number) => yaw + clamp(wrapAngle(aim - yaw), -AHEAD, AHEAD);

/** So much of each kick the foot is on the ground; how much speed (m/s) is lost rolling before the next one. */
export const STROKE = 0.45, ROLLS = 0.4;

/** The fastest it goes on the flat, pushing. */
export function cruiseOf(kind: BoardKind, fast: boolean, grip: Grip, draft: boolean) {
    const b = BOARDS[kind];
    return (fast ? b.sprint : b.cruise) * grip.top * (draft ? 1.15 : 1);
}

/** Up to speed one ends the kick one is in and rolls, until ROLLS of it is lost: never a push begun and dropped tick by tick. */
function wantsPush(r: Roll, was: boolean, want: number): boolean {
    if (r.v >= want - 0.02 && (!was || r.push > 0.85)) r.rolls = true;
    else if (r.v < want - Math.min(ROLLS, 0.15 * want)) r.rolls = false;
    return !r.rolls;
}

export function stepRoll(kind: BoardKind, r: Roll, i: RollInput, dt: number) {
    const b = BOARDS[kind];
    // hills: down one rolls faster, up one slows (no pushing past it)
    const hill = -G * HILL * Math.sin(clamp(i.slope, -0.6, 0.6));
    // Surface affects how fast we can push, never clips incoming momentum.
    const top = b.top;
    const cruise = cruiseOf(kind, i.fast, i.grip, i.draft);
    const was = r.pushing;
    r.pushing = false;
    if (i.ahead < -0.1) {
        // a foot down (or the scooter's brake): slows to a stop, never backwards
        r.v = to(r.v, 0, b.brake * -i.ahead * dt);
    } else if (i.ahead > 0.05 && wantsPush(r, was, cruise * Math.min(1, i.ahead))) {
        // a kick: the push comes in strokes, about one a second
        r.pushing = true;
        if (!was) r.push = 0;
        const want = Math.max(r.v, cruise * Math.min(1, i.ahead));
        r.push = (r.push + dt * (kind === 'kick' ? 1.6 : kind === 'bmx' ? 2.4 : 1.1)) % 1;
        const stroke = r.push < STROKE ? 1.5 : 0.35;
        r.v = to(r.v, want, b.accel * stroke * (r.v < 2 ? 1.4 : 1) * dt);
    }
    // A rider waiting by the rack holds still on the slab's slight grade.
    if (r.pushing || Math.abs(r.v) > 0.03 || Math.abs(hill) > 0.6) r.v += hill * dt;
    if (!r.pushing) r.v = to(r.v, 0, (b.coast + i.grip.drag) * dt);
    else r.v = to(r.v, 0, i.grip.drag * dt);
    r.v = clamp(r.v, -2, top);
    if (r.v > i.block) r.v = Math.max(i.block, r.v - CRASH * dt);
    // turning: towards where one looks, no more than the wheels hold
    const most = Math.min(b.turn, (b.grip * (i.grip.hold ?? 1)) / Math.max(0.5, Math.abs(r.v)));
    const want = clamp(wrapAngle(i.aim - r.yaw) * FOLLOW, -most, most);
    r.rate = to(r.rate, want, 12 * dt);
    r.yaw = wrapAngle(r.yaw + r.rate * dt);
}

/** What came of it: `got`, the speed forward the body ended with. */
export function blockedRoll(r: Roll, got: number, dt: number) {
    const held = Math.abs(got) < Math.abs(r.v) - 0.3;
    r.stuck = held ? r.stuck + 1 : 0;
    if (r.stuck < 3) return;
    if (r.v > 0 && got < r.v - 0.3) r.v = Math.max(got, r.v - CRASH * dt, 0);
}

/** How far the rider leans into a turn (rad, rotation.z sense: left is up). */
export const leanOf = (v: number, rate: number) => clamp(Math.atan((v * rate) / 9.81), -0.5, 0.5);

/** The speed (m/s) up from the ground an ollie of `held` seconds' crouch gives, at gravity `g`. */
export function popSpeed(kind: BoardKind, held: number, g: number): number {
    const h = BOARDS[kind].pop * (0.78 + 0.22 * clamp(held / 0.22, 0, 1));
    return Math.sqrt(2 * g * h);
}

/** Pump out of a clean trick. A standing flip cannot propel the board. */
export function pump(kind: BoardKind, speed: number, chain: number) {
    return speed < 2 ? speed : Math.min(BOARDS[kind].top, speed + Math.min(1.5, 0.65 + chain * 0.18));
}

/** A jump release just before contact survives until the next grounded tick. */
export class PopBuffer {
    left = 0;
    held = 0;

    tick(released: boolean, held: number, ready: boolean, dt: number, window: number) {
        if (released) { this.left = window; this.held = held; }
        else this.left = Math.max(0, this.left - dt);
        if (!ready || !this.left) return false;
        this.left = 0;
        return true;
    }
}

/** Time to tuck, roll and get back on the board, in seconds. */
export const BAIL_TIME = .78;
