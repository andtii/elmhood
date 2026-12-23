// Hälsningstavlan (packages/protocol/src/greeting.ts): where the billboard, the rockets and the
// planes are and when (pure, tested in plan.test.ts); the drawing is Halsning.tsx. Everything
// follows the shared clock, so everyone sees the same planes and rockets at the same moment.

/** The billboard: where it stands (world, the middle between its legs; the east end of Stortorget),
 *  which way its face looks (three.js rotation.y: -π/2 faces -x, west over the square), its size and
 *  how high its lower edge is above the ground (m). */
export const BOARD = { x: 198, z: -40, yaw: -Math.PI / 2, w: 46, h: 23, bottom: 14 };

/** The planes: round this middle, this far out, this high above the ground there, this fast (m/s). */
export const LOOP = { x: 165, z: -44, r: 105, up: 52, speed: 32 };
export const PLANES = 3;

/** One rocket this often (s). */
export const ROCKET_EVERY = 0.9;

/** Where plane `i` is at `s` seconds of the shared clock: its place on the loop and its heading
 *  (three.js rotation.y of something whose nose points along +z). They fly anticlockwise seen from
 *  above, so the middle of the loop is on their left. */
export function planeAt(i: number, s: number): { x: number; z: number; yaw: number; bank: number } {
    const a = s * (LOOP.speed / LOOP.r) + (i * 2 * Math.PI) / PLANES;
    const x = LOOP.x + Math.cos(a) * LOOP.r, z = LOOP.z - Math.sin(a) * LOOP.r;
    return { x, z, yaw: Math.atan2(-Math.sin(a), -Math.cos(a)), bank: 0.22 };
}

/** A number from 0 to 1 for `n` and `k`, the same on every machine. */
export function hash(n: number, k: number): number {
    let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
}

export type Rocket = { n: number; at: number; x: number; z: number; up: number; wide: number; ink: number };
/** Rocket number `n`: when it goes up (s of the shared clock), from where (along the billboard and a
 *  little behind it), how high and wide it bursts, its colour. */
export function rocket(n: number): Rocket {
    const along = (hash(n, 1) * 2 - 1) * (BOARD.w / 2 + 12), behind = 4 + hash(n, 2) * 18;
    const s = Math.sin(BOARD.yaw), c = Math.cos(BOARD.yaw);
    return {
        n, at: n * ROCKET_EVERY,
        x: BOARD.x + c * along - s * behind, z: BOARD.z - s * along - c * behind,
        up: BOARD.bottom + BOARD.h + 8 + hash(n, 3) * 26, wide: 10 + hash(n, 4) * 9, ink: Math.floor(hash(n, 5) * 6),
    };
}
/** The rockets whose show isn't over at `s` (each lasts `life` s), oldest first. */
export function rocketsAt(s: number, life: number): Rocket[] {
    const last = Math.floor(s / ROCKET_EVERY), first = Math.ceil((s - life) / ROCKET_EVERY);
    const out: Rocket[] = [];
    for (let n = Math.max(0, first); n <= last; n++) out.push(rocket(n));
    return out;
}

/** Where a photo of `w` × `h` is drawn into a frame of `fw` × `fh`: cropped to fill it, kept in the middle (a face is seldom at the edge). */
export function cover(w: number, h: number, fw: number, fh: number): { sx: number; sy: number; sw: number; sh: number } {
    const k = Math.max(fw / w, fh / h), sw = fw / k, sh = fh / k;
    return { sx: (w - sw) / 2, sy: Math.max(0, (h - sh) * 0.35), sw, sh };
}

const WEEKDAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
/** "onsdag 23 december 2026" for 2026-12-23 (day 0, 1970-01-01, was a Thursday). */
export function nice(day: string): string {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const n = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
    return `${WEEKDAYS[(n + 3) % 7]} ${d} ${MONTHS[m - 1]} ${y}`;
}
