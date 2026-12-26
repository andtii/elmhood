// The company the balloon keeps on a flying day: some two dozen others that go with it, round about it, a little lower and higher.
// Pure, tested in company.test.ts on the town's own houses and trees, from the shared clock: everybody sees the same ones, and
// nothing is sent.
//
// Each has its place beside the one people ride and keeps it all the way, so no two ever meet. While that one stands on its field
// they wait over it, lower. Before the first flight they come drifting in from the south-west, and after the last one, or when the
// weather calls the next off, they drift away north-east: so far off that they are drawn small before they are gone.
import { rng } from '../world/nature/rand.ts';
import { balloonAt, BEFORE, FIELD, flights, flown, newBalloonFrame } from './flight.ts';

export const COUNT = 24;
/** How far from the ridden one the nearest has its place (m), and how much farther out each next one, round and round. */
const NEXT = 46, OUT = 0.75, GOLDEN = 2.39996;
/** How high over the field the baskets are up there (m), and so much lower while the ridden one is down. */
export const LOW = 92, HIGH = 160, SINK = 42;
/** They come from so far off and go so far (m), smaller from `FADE` on. */
export const AWAY = 2000, FADE = 1200;
const DOWNWIND = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
/** Each strays so far from its place (m), and rises and sinks so much. */
export const STRAY = 4, BOB = 2.5;
/** As large as the largest, and the smallest, beside the one people ride. */
export const SIZES = [0.86, 1.15] as const;
/** How many patterns there are (cloth.ts), and sets of colours. */
export const PATTERNS = 9;
/** Made up: no company's colours, no known figure's. */
export const COLOURS: readonly (readonly [string, string, string])[] = [
    ['#c8452f', '#f3ead2', '#e9b44c'], ['#2f5f8a', '#f3ead2', '#c8452f'], ['#e07a2c', '#5b2a4e', '#f6d28b'], ['#2d7f78', '#f2d06b', '#f7f1df'],
    ['#8c2f4b', '#f0a45d', '#f5e6c8'], ['#f0c23a', '#b8322a', '#2b3f6b'], ['#4d8f4a', '#f1e7c6', '#d9663a'], ['#6a4c93', '#f2b8c6', '#fff3d6'],
    ['#3aa0c9', '#ffe08a', '#e4572e'], ['#d94f70', '#ffd9a0', '#7a2048'], ['#1f3b57', '#e98a3a', '#f4e3bd'], ['#b5cf5a', '#27665a', '#fbf4d8'],
];

export type One = { /** its place beside the ridden one, and how high over the field */ x: number; z: number; y: number; size: number; yaw: number; turn: number; pattern: number; colours: number; /** its burner: every so many s, burning so long, beginning at */ every: number; on: number; from: number };

let made: One[] | null = null;
export function balloons(): One[] {
    if (made) return made;
    const r = rng(20270102);
    return (made = Array.from({ length: COUNT }, (_, i) => {
        const d = NEXT * Math.sqrt(1 + OUT * i), a = i * GOLDEN + 0.6;
        return {
            // (heights in turn, so that the nearest ones too are some lower and some higher)
            x: d * Math.cos(a), z: d * Math.sin(a), y: LOW + (HIGH - LOW) * ((i * 0.618034 + 0.2) % 1), size: SIZES[0] + (SIZES[1] - SIZES[0]) * r(), yaw: r() * 6.283, turn: (r() - 0.5) * 0.03,
            pattern: (i * 4 + 3) % PATTERNS, colours: (i * 5) % COLOURS.length, every: 17 + 20 * r(), on: 2 + 2.4 * r(), from: r() * 37,
        };
    }));
}

const ease = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
/** How it burns `t` s into the day: it catches at once and dies down a little slower. */
export function burnOf(b: One, t: number): number { const p = (((t + b.from) % b.every) + b.every) % b.every; return Math.max(0, Math.min(1, p / 0.2, (b.on - p) / 0.5)); }

export type Company = { /** x, y, z, how large (0: not there), yaw, how its burner burns (0..1), for each */ at: Float32Array };
export const newCompany = (): Company => ({ at: new Float32Array(COUNT * 6) });
/** Those there are just now, while they are drawn: for their sound. */
export const companyNow: { now: Company | null } = { now: null };
/** Can any of them be there at `ms`: a flying day, from when they begin to come in. */
export const companyOut = (ms: number) => flights.window(ms) !== null;

const lead = newBalloonFrame();
/** All of them at the server's time `ms`; `off(at)`: is the flight that goes at `at` called off? */
export function companyAt(ms: number, off: (at: number) => boolean, out: Company): Company {
    const a = out.at, g = flights.window(ms), list = balloons();
    a.fill(0);
    if (!g) return out;
    const { was, will } = flown(g, off);
    if (!was && !will) return out;
    // they come, or go, in the minutes before a flight that begins, or ends, the flying
    const k = was === will ? 1 : ease((g.since + BEFORE) / BEFORE), way = will ? (k - 1) * AWAY : (was === will ? 0 : k * AWAY), far = Math.abs(way), t = ms / 1000;
    const size = 1 - ease((far - FADE) / (AWAY - FADE));
    if (size <= 0) return out;
    balloonAt(ms, off, lead);
    const sunk = SINK * (1 - Math.max(ease((lead.y - FIELD.y) / LOW), ease(far / 400)));
    for (let i = 0; i < COUNT; i++) {
        const b = list[i]!, j = i * 6;
        a[j] = lead.x + b.x + way * DOWNWIND.x + STRAY * Math.sin(t / 41 + b.from);
        a[j + 1] = FIELD.y + b.y - sunk + BOB * Math.sin(t / 23 + b.from * 2);
        a[j + 2] = lead.z + b.z + way * DOWNWIND.z + STRAY * Math.sin(t / 53 + b.from * 3);
        a[j + 3] = b.size * size; a[j + 4] = (b.yaw + b.turn * (t % 1e5)) % 6.283185307179586; a[j + 5] = burnOf(b, t % 1e6);
    }
    return out;
}
