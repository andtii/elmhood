// The jump plane: when each flight goes, its way out along the strip, up over the forest and Möckeln, over the field with the door open
// and down again, and where it is at a moment (docs/design/airplane.md). Pure, tested in flight.test.ts. Nothing is sent: every page
// reckons it from the clock.
import type { DeckFrame } from '../vehicles/deck.ts';
import { Flights } from '../vehicles/flights.ts';
import { curvature, paced, placeOn, rounded, sampled, spotAt, type Loop, type P } from '../vehicles/loop.ts';
import type { Limits } from '../world/badWeather.ts';
import { A, E, onStrip, stripGround, U } from './field.ts';

/** The first flight and the last (minutes into the Swedish day), and between them. */
export const FIRST = 540, LAST = 1200, EVERY = 15;
/** A slot's window begins so long before it goes (min): by then the last one is down. */
export const BEFORE = 5;
/** The weather it stays down in. */
export const LIMITS: Limits = { before: 10, after: 40, wind: 11, wet: 1.5, fog: true };
/** So high over the field one jumps (m): what a phone still sees the ground from. */
export const HIGH = 600;
export const flights = new Flights({ first: FIRST, last: LAST, every: EVERY, before: BEFORE, open: () => true });

/** Where it stands: on the way from the hangars to the strip, its nose to the strip. */
export const STAND = { s: 351, w: -24 };
/** Taxiing, in the air, on its way in, and round by the hangars (m/s); speeding up and slowing down (m/s²); how hard it turns (m/s²). */
const TAXI = 7, FAST = 38, FINAL = 31, PUSH = 2.1, SIDE = 3.6, TURN = 4.6;
/** Along the strip (m from its south end): it lines up, leaves the ground, and touches it again. */
const LINED = 112, LIFT = 330, TOUCH = 520;
/** The door is open over so much of the run along the strip (m), and shuts in good time before it turns. */
const OPEN = -620, SHUT = 760;
/** It banks this much of what the bend asks for: whoever stands in it stands upright, and with all of it their head would be in the wall. */
const BANK = 0.5;
/** Every so many metres; half of what a climb's ends are rounded over, and a bank's. */
const STEP = 3, SOFT = 170, LEAN = 60;

const at = (s: number, w: number): P => { const p = onStrip(s, w); return [p.x, p.z]; };
/** Its corners: out to the south end, round, off to the north; up over the forest, the lake and Bökhult; along the strip up there; and down in the north-east, in from there. */
const CORNERS: P[] = [
    at(STAND.s, STAND.w), at(STAND.s, 7), at(24, 7), at(24, -8), at(62, -8), at(LINED, 0),
    at(1180, 0), [2080, -4120], [1240, -4050], [820, -3000], at(-1500, -900), at(-1500, 0),
    at(1400, 0), [3350, -3900], [4250, -4700], [3850, -5550], at(3000, 0),
    at(372, 0), at(372, -36), at(STAND.s, -36),
];

export type Way = { l: Loop; /** by sample: how high over the field, the bank and the climb (rad) */ high: Float64Array; roll: Float64Array; slope: Float64Array; /** the samples between which one may jump */ open: number; shut: number; time: number; /** s: off the ground, the door open and shut, on it again */ lift: number; opens: number; shuts: number; touch: number };

/** The mean over `r` samples to either side. */
function soft(a: Float64Array, r: number): Float64Array {
    const n = a.length, sum = new Float64Array(n + 1), out = new Float64Array(n);
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i]! + a[i]!;
    for (let i = 0; i < n; i++) { const lo = Math.max(0, i - r), hi = Math.min(n, i + r + 1); out[i] = (sum[hi]! - sum[lo]!) / (hi - lo); }
    return out;
}
let made: Way | null = null;
export function way(): Way {
    if (made) return made;
    const ring = rounded(CORNERS, 1.5, 430), l = sampled([...ring, ring[0]!], STEP), n = l.n, s = new Float64Array(n + 1), w = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) { const dx = l.x[i]! - A.x, dz = l.z[i]! - A.z; s[i] = dx * U.x + dz * U.z; w[i] = dx * E.x + dz * E.z; }
    /** the first sample from `from` on its way along the strip that is past `m`, going north (1) or south (-1) */
    const past = (m: number, dir: 1 | -1, from: number) => { for (let i = from; i < n; i++) if (Math.abs(w[i]!) < 1 && (s[i + 1]! - s[i]!) * dir > 0 && (s[i]! - m) * dir >= 0) return i; throw new Error(`no ${m}`); };
    const lined = past(LINED + 6, 1, 0), lift = past(LIFT, 1, lined), up = past(-950, 1, lift + 700), open = past(OPEN, 1, up), shut = past(SHUT, 1, open), over = past(1000, 1, shut), final = past(2300, -1, over), touch = past(TOUCH, -1, final), slow = past(400, -1, touch), turned = slow + 3;
    paced(l, { fast: (i) => (i < lined ? TAXI : i < final ? FAST : i < slow ? FINAL : i < turned ? TAXI : TURN), side: SIDE, push: PUSH, calls: { slow: TAXI, within: 0 } });
    // straight up and straight down, their ends rounded; on the ground it stays on it
    const r = Math.round(SOFT / STEP), raw = new Float64Array(n + 1), a = lift + r, d = touch - r;
    for (let i = 0; i <= n; i++) raw[i] = i < a || i > d ? 0 : i < up ? (HIGH * (i - a)) / (up - a) : i <= over ? HIGH : (HIGH * (d - i)) / (d - over);
    const high = soft(raw, r), lean = new Float64Array(n + 1), climb = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) {
        lean[i] = BANK * Math.atan((l.v[i]! ** 2 * curvature(l.yaw, STEP, i)) / 9.81) * Math.min(1, high[i]! / 25);
        climb[i] = i > 0 && i < n ? Math.atan((high[i + 1]! - high[i - 1]!) / (2 * STEP)) : 0;
    }
    const t = (i: number) => l.t[i]!;
    return (made = { l, high, roll: soft(soft(lean, LEAN / STEP), LEAN / STEP), slope: climb, open, shut, time: t(n), lift: t(lift), opens: t(open), shuts: t(shut), touch: t(touch) });
}

export type PlaneFrame = DeckFrame & {
    /** this window's flight: when it goes (ms; NaN: none), called off, and s since it went (-1: it hasn't, or is back) */
    at: number; off: boolean; t: number;
    /** its speed (m/s), how high over the field (m), and up there with the door open */
    v: number; high: number; jump: boolean;
};
export const newPlaneFrame = (): PlaneFrame => ({ x: 1e9, y: 0, z: 1e9, yaw: 0, slope: 0, roll: 0, standing: true, at: NaN, off: false, t: -1, v: 0, high: 0, jump: false });

const spot = { i: 0, u: 0, v: 0 }, place = { x: 0, z: 0, yaw: 0 };
/** Its frame `t` s of its way (0: where it stands). */
function put(t: number, out: PlaneFrame) {
    const { l, high, roll, slope, opens, shuts } = way();
    placeOn(l, spotAt(l, t, 0, l.n, spot), place);
    const { i, u } = spot, dx = place.x - A.x, dz = place.z - A.z, s = dx * U.x + dz * U.z, w = dx * E.x + dz * E.z, mix = (a: Float64Array) => a[i]! + (a[i + 1]! - a[i]!) * u;
    out.x = place.x; out.z = place.z; out.yaw = place.yaw; out.v = spot.v; out.high = mix(high); out.roll = mix(roll); out.jump = t >= opens && t < shuts;
    out.y = stripGround(s, w) + out.high;
    // on the ground it leans as the ground does under its wheels
    const low = Math.max(0, 1 - out.high), ahead = -Math.sin(out.yaw) * U.x - Math.cos(out.yaw) * U.z, side = -Math.sin(out.yaw) * E.x - Math.cos(out.yaw) * E.z;
    out.slope = mix(slope) + (low ? low * Math.atan((stripGround(s + 2 * ahead, w + 2 * side) - stripGround(s - 2 * ahead, w - 2 * side)) / 4) : 0);
}

/** The plane at the server's time `ms`; `off(at)`: is the flight that goes at `at` called off? */
export function planeAt(ms: number, off: (at: number) => boolean, out: PlaneFrame): PlaneFrame {
    const g = flights.window(ms);
    out.at = g && g.goes ? g.at : NaN; out.off = !!g?.goes && off(g.at);
    const t = g?.goes && !out.off ? g.since * 60 : -1, up = t > 0 && t < way().time;
    put(up ? t : 0, out);
    out.standing = !up; out.t = up ? t : -1;
    return out;
}
