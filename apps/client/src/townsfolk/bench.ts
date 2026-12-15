// Somebody on a bench (plan.ts `sit`): where on it, and how far they have sat down. Pure, tested.
import { BENCH_H, BENCH_PLACES } from '../seats/benches.ts';
import { SIT_TOP } from '../seats/types.ts';
import type { Place } from '@elmhood/walk';

/** How long sitting down and getting up take (ms). */
export const SIT_MS = 900;
/** Where a sitter's feet are above the bench's foot (m): the figure's sit pose puts its seat SIT_TOP above them. */
export const SIT_LIFT = BENCH_H - SIT_TOP;

/** The bench's place `seat` (0..2): where one sits, and the key players' seats have for it (seats/benches.ts). */
export function benchPlace(bench: Place, seat: number): { x: number; z: number; key: string } | null {
    if (!bench.s) return null;
    const [x, z, a] = bench.s, u = BENCH_PLACES[seat] ?? 0, c = Math.cos(a), s = Math.sin(a);
    return { x: x + u * c + 0.02 * s, z: z - u * s + 0.02 * c, key: `room/bench-${bench.id}/${seat}` };
}

/** How far down somebody is (0: standing in front, 1: sitting), `into` ms into a stop of `long` ms. */
export function seated(into: number, long: number): number {
    const f = Math.min(into, long - into) / SIT_MS;
    return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f);
}

/** A sitter who gives up their place to a player stands this much further out in front of the bench (m). */
export const MAKE_ROOM = 0.5;

/** `give` (1: the place is theirs, 0: a player's) after `dt` s, on the way to `want`: as long as sitting down takes. */
export function toward(give: number, want: number, dt: number): number {
    if (Number.isNaN(give)) return want;
    const step = (dt * 1000) / SIT_MS;
    return want > give ? Math.min(want, give + step) : Math.max(want, give - step);
}
