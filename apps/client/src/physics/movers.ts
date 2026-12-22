// Everyone near the local player that it can bump into (crowd.ts): other players now, animals
// and commuters can add themselves the same way. Sources fill a shared pool once per tick, before
// the world steps; the player's body reads it after. The pool only grows (no per-tick allocation).
import type { Mover } from './crowd.ts';

/** What one bumps into is looked for this near (m). */
const REACH = 3;
/** Writes the movers within `reach` of (x, z) into `out` from index `n`; returns the new count. */
export type MoverSource = (out: Mover[], n: number, x: number, z: number, reach: number) => number;

const sources = new Set<MoverSource>();
export const pool: Mover[] = [];

export function addMoverSource(fn: MoverSource): () => void {
    sources.add(fn);
    return () => sources.delete(fn);
}

/** A pool slot to fill (grows the pool when needed). */
export function slot(out: Mover[], i: number): Mover {
    return out[i] ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 0, h: 0 };
}

/** Collects every source's movers within `reach` of (x, z) into `pool[0..count)`. */
export function gather(x: number, z: number, reach = REACH): number {
    let n = 0;
    for (const fn of sources) n = fn(pool, n, x, z, reach);
    return n;
}
