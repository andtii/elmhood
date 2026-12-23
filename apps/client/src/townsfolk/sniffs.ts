// Whoever is out with a dog stops now and then while it sniffs at something: where and how long follows from the walk, so everybody sees them
// stand at the same places. Pure, tested.
import type { Path } from '@elmhood/walk';
import { rng } from '../world/nature/rand.ts';
import { hashString } from '@elmhood/protocol';

/** A stop: after s m, for ms; `yaw`: facing that way (post.ts), `does`: what for (pauses.ts). */
export type Sniff = { s: number; ms: number; yaw?: number; does?: 'window' | 'phone' };
/** From one to the next (m), how long (ms), and never nearer a street one goes over, or either end (m). */
const APART = [22, 60] as const, LONG = [3000, 9000] as const, CLEAR = 3, ENDS = 12;

/** Where the dog of walk `id` stops along `path`, in order. */
export function sniffs(id: string, path: Pick<Path, 'len' | 'cross'>): Sniff[] {
    const r = rng(hashString(`sniff:${id}`)), out: Sniff[] = [], next = () => APART[0] + r() * (APART[1] - APART[0]);
    for (let s = ENDS + r() * APART[1]; s < path.len - ENDS; s += next()) {
        const at = s, ms = LONG[0] + r() * r() * (LONG[1] - LONG[0]);
        if (!path.cross.some((c) => at > c.from - CLEAR && at < c.to + CLEAR)) out.push({ s: at, ms });
    }
    return out;
}

/** The one they stand at, `s` m on their way, or null. */
export function sniffing(list: readonly Sniff[], s: number): Sniff | null {
    for (const q of list) if (Math.abs(q.s - s) < 0.005) return q;
    return null;
}
