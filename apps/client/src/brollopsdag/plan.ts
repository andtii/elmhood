// A wedding anniversary on Stortorget, for one day only (Ronnie and Itte, 37 years, 23 December
// 2026): a giant billboard over the east end of the square, fireworks above it, and three planes
// circling the square towing banners. What is where and when (pure, tested in plan.test.ts); the
// drawing is Brollopsdag.tsx. Everything follows the shared clock, so everyone sees the same planes
// and rockets at the same moment. Remove this folder (and its line in Game.tsx) after the day.

/** The day it is shown, in Swedish time. */
export const DAY = '2026-12-23';
export const TITLE = 'Grattis på bröllopsdagen', YEARS = '37 år', BANNER = '37 år – grattis Ronnie och Itte!';

/** The billboard: where it stands (world, the middle between its legs), which way its face looks
 *  (three.js rotation.y: 0 faces +z; π/2 faces +x, -π/2 faces -x, west over the square), its size
 *  and how high its lower edge is above the ground (m). */
export const BOARD = { x: 198, z: -40, yaw: -Math.PI / 2, w: 46, h: 23, bottom: 14 };

/** The planes: round this middle, this far out, this high above the ground there, this fast. */
export const LOOP = { x: 165, z: -44, r: 105, up: 52, speed: 32 };
export const PLANES = 3;

/** Rockets: one this often (s), from these places round the billboard, bursting this high (m). */
export const ROCKET_EVERY = 0.9;

const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The date (YYYY-MM-DD) in Sweden at `ms`. */
export const swedishDay = (ms: number) => fmt.format(ms);
/** Whether it is shown at `ms` (or always, with `?brollopsdag=1` to look at it on another day). */
export const isOn = (ms: number, force = false) => force || swedishDay(ms) === DAY;

/** Where plane `i` is at `s` seconds of the shared clock: its place on the loop and its heading
 *  (three.js rotation.y of something whose nose points along +z). They fly anticlockwise seen from above. */
export function planeAt(i: number, s: number): { x: number; z: number; yaw: number; bank: number } {
    const w = LOOP.speed / LOOP.r, a = s * w + (i * 2 * Math.PI) / PLANES;
    const x = LOOP.x + Math.cos(a) * LOOP.r, z = LOOP.z - Math.sin(a) * LOOP.r;
    // the way it goes: d/da of (cos a, -sin a) = (-sin a, -cos a)
    const dx = -Math.sin(a), dz = -Math.cos(a);
    return { x, z, yaw: Math.atan2(dx, dz), bank: 0.22 };
}

/** A number from 0 to 1 for `n` and `k`, the same on every machine. */
export function hash(n: number, k: number): number {
    let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
}

export type Rocket = { n: number; at: number; x: number; z: number; up: number; wide: number; ink: number };
/** Rocket number `n`: when it goes up (s of the shared clock), from where, how high and wide it bursts, its colour. */
export function rocket(n: number): Rocket {
    const side = hash(n, 1) * 2 - 1, back = hash(n, 2);
    // along the billboard and a little behind it, so the bursts stand round its face
    const along = side * (BOARD.w / 2 + 12), behind = 4 + back * 18;
    const s = Math.sin(BOARD.yaw), c = Math.cos(BOARD.yaw);
    return {
        n, at: n * ROCKET_EVERY,
        x: BOARD.x + c * along - s * behind, z: BOARD.z - s * along - c * behind,
        up: BOARD.bottom + BOARD.h + 8 + hash(n, 3) * 26, wide: 10 + hash(n, 4) * 9, ink: Math.floor(hash(n, 5) * 6),
    };
}
/** The rockets whose show isn't over at `s` (each lasts `life` s): the newest last. */
export function rocketsAt(s: number, life: number): Rocket[] {
    const last = Math.floor(s / ROCKET_EVERY), first = Math.ceil((s - life) / ROCKET_EVERY);
    const out: Rocket[] = [];
    for (let n = Math.max(0, first); n <= last; n++) out.push(rocket(n));
    return out;
}
