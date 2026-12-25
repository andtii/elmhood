// The sky full of balloons on a flying day: hundreds of them, drifting with the wind over the town, higher than the one people
// ride. Pure, tested in sky.test.ts, from the shared clock: everybody sees the same ones, and nothing is sent.
//
// They lie in layers, each 44 m over the last. A layer drifts as one, so no two in it ever meet, and none leaves its layer. What
// drifts out over one edge of the square comes in over the opposite one: that far off nobody sees it happen, for there it is
// drawn small. In the morning they come in over the edges, and after the last flight they drift out and don't come back.
import { rng } from '../world/nature/rand.ts';
import { BEFORE, EVERY, FIELD, FIRST, flights, LAST } from './flight.ts';

/** The layers, how high the lowest is over the field (its baskets) and between them; the square they drift in (m a side) and its middle. */
export const LAYERS = 13, LOWEST = 178, BETWEEN = 44, SPAN = 3800, MID = { x: -60, z: -180 };
/** How many stand in each layer: so many across, and so many along. */
const ACROSS = 7, ALONG = 5;
export const COUNT = LAYERS * ACROSS * ALONG;
/** Drawn smaller the last stretch to the edge (m). */
const RIM = 260;
/** They come in over the edges from so long before the first flight, and go out over them from so long after the last (min). */
export const COME = 45, GO = 20;
/** Rises and sinks so much (m); as large as the largest, and the smallest, beside the one people ride. */
export const BOB = 3, SIZES = [0.86, 1.2] as const;
/** How many patterns there are (cloth.ts), and sets of colours. */
export const PATTERNS = 9;
/** Made up: no company's colours, no known figure's. */
export const COLOURS: readonly (readonly [string, string, string])[] = [
    ['#c8452f', '#f3ead2', '#e9b44c'], ['#2f5f8a', '#f3ead2', '#c8452f'], ['#e07a2c', '#5b2a4e', '#f6d28b'], ['#2d7f78', '#f2d06b', '#f7f1df'],
    ['#8c2f4b', '#f0a45d', '#f5e6c8'], ['#f0c23a', '#b8322a', '#2b3f6b'], ['#4d8f4a', '#f1e7c6', '#d9663a'], ['#6a4c93', '#f2b8c6', '#fff3d6'],
    ['#3aa0c9', '#ffe08a', '#e4572e'], ['#d94f70', '#ffd9a0', '#7a2048'], ['#1f3b57', '#e98a3a', '#f4e3bd'], ['#b5cf5a', '#27665a', '#fbf4d8'],
];

export type One = { layer: number; /** where in the square it stood at the beginning of time, 0..SPAN */ u: number; v: number; y: number; size: number; yaw: number; turn: number; pattern: number; colours: number; /** its burner: every so many s, burning so long, beginning at */ every: number; on: number; from: number };
/** How each layer drifts (m/s): north-east as the clouds do, turning with the height. */
export const DRIFT = Array.from({ length: LAYERS }, (_, k) => { const a = -0.95 + (k / (LAYERS - 1)) * 1.25, v = 1.7 + 0.13 * k; return { x: v * Math.cos(a), z: v * Math.sin(a) }; });

let made: One[] | null = null;
export function balloons(): One[] {
    if (made) return made;
    const r = rng(20270102), out: One[] = [];
    for (let k = 0; k < LAYERS; k++) {
        const du = r() * SPAN, dv = r() * SPAN, w = SPAN / ACROSS, h = SPAN / ALONG;
        for (let i = 0; i < ACROSS * ALONG; i++) out.push({
            layer: k, u: (du + ((i % ACROSS) + 0.12 + 0.76 * r()) * w) % SPAN, v: (dv + (Math.floor(i / ACROSS) + 0.08 + 0.84 * r()) * h) % SPAN,
            y: FIELD.y + LOWEST + k * BETWEEN, size: SIZES[0] + (SIZES[1] - SIZES[0]) * r(), yaw: r() * 6.283, turn: (r() - 0.5) * 0.03,
            pattern: Math.floor(r() * PATTERNS), colours: Math.floor(r() * COLOURS.length), every: 17 + 24 * r(), on: 1.8 + 2.6 * r(), from: r() * 41,
        });
    }
    return (made = out);
}

const ease = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };

/** When they begin to come in and to go out on the day of `ms` (s); null: not that day. */
function open(ms: number): [number, number] | null {
    if (flights.pretend !== null) return [-Infinity, Infinity];
    const { day } = flights.local(ms);
    return flights.open(day) ? [flights.real(day, FIRST - COME) / 1000, flights.real(day, LAST + GO) / 1000] : null;
}
/** Is any of them in the sky at `ms`? (The longest way across takes some three quarters of an hour.) */
export function skyOpen(ms: number): boolean { const o = open(ms), t = ms / 1000; return !!o && t > o[0] && t < o[1] + 3600; }
/** How much of the sky the weather lets be there, 0..1: as the flights are called off, `off(at)`; over three minutes. */
export function skyShare(ms: number, off: (at: number) => boolean): number {
    const g = flights.window(ms);
    if (!g) return 1;   // before the first one, coming in
    const on = (slot: number) => (off(flights.real(g.day, flights.pretend === null ? Math.max(FIRST, Math.min(LAST, slot)) : slot)) ? 0 : 1);
    const k = ease((g.since + BEFORE) / 3);
    return on(g.slot - EVERY) * (1 - k) + on(g.slot) * k;
}

export type Sky = { /** x, y, z, how large (0: not there), yaw, how its burner burns (0..1), for each */ at: Float32Array; n: number };
/** Those there are just now, while they are drawn: for their sound. */
export const skyNow: { now: Sky | null } = { now: null };
export const newSky = (): Sky => ({ at: new Float32Array(COUNT * 6), n: COUNT });

/** Which square it is in, counted from the first one: it changes when it drifts out over an edge and in again. */
const turnsOf = (at: number) => Math.floor(at / SPAN);
/** Is it there at `t` (s): did it come in after the first came, and hasn't it gone out since the last? */
function here(b: One, t: number, o: [number, number]): boolean {
    const d = DRIFT[b.layer]!;
    const crossed = (from: number, to: number) => turnsOf(b.u + d.x * from) !== turnsOf(b.u + d.x * to) || turnsOf(b.v + d.z * from) !== turnsOf(b.v + d.z * to);
    return (o[0] === -Infinity || (t > o[0] && crossed(o[0], t))) && (t < o[1] || !crossed(o[1], t));
}
/** How it burns `t` s into the day: it catches at once and dies down a little slower. */
export function burnOf(b: One, t: number): number { const p = (((t + b.from) % b.every) + b.every) % b.every; return Math.max(0, Math.min(1, p / 0.2, (b.on - p) / 0.5)); }

/** All of them at the server's time `ms`. */
export function skyAt(ms: number, share: number, out: Sky): Sky {
    const t = ms / 1000, o = open(ms), a = out.at, list = balloons();
    for (let i = 0; i < COUNT; i++) {
        const b = list[i]!, d = DRIFT[b.layer]!, k = i * 6;
        a[k + 3] = 0;
        if (!o || share <= 0 || !here(b, t, o)) continue;
        const u = (((b.u + d.x * t) % SPAN) + SPAN) % SPAN, v = (((b.v + d.z * t) % SPAN) + SPAN) % SPAN;
        a[k] = MID.x - SPAN / 2 + u; a[k + 1] = b.y + BOB * Math.sin(t / 23 + b.from) + (1 - share) * 250; a[k + 2] = MID.z - SPAN / 2 + v;
        a[k + 3] = b.size * ease(Math.min(u, v, SPAN - u, SPAN - v) / RIM) * share;
        a[k + 4] = (b.yaw + b.turn * (t % 1e5)) % 6.283185307179586; a[k + 5] = burnOf(b, t % 1e6);
    }
    return out;
}
