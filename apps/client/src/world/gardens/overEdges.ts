// The gardens' ways that go on over their tile's edge to a street in the next tile. A tile is planned by itself, so which do is
// worked out once for the whole town as the client is built (tools/scripts/edgeWays.ts): the tile a way comes from is told that it goes
// on, and the next one lays the rest of it. Pure.
import type { XZ } from '@elmhood/town-kit';
import type { Garden, Strip } from './plan.ts';
import type { Beyond } from './ways.ts';

/** A tile's: where its own ways leave it and go on (dm), and the rest of its neighbours', each from the edge to its street. */
export type Edges = { out: XZ[]; in: Strip[] };

export const outAt = ([x, z]: XZ): XZ => [Math.round(x * 10), Math.round(z * 10)];

export function goesOn(e: Edges | undefined): Beyond | undefined {
    if (!e?.out.length) return undefined;
    const at = new Set(e.out.map(String));
    return (s) => at.has(String(outAt(s.b)));
}

/** The neighbours' ways as ground of their own, by which hedges open and things give way as for the tile's own. */
export const comingIn = (e: Edges | undefined): Garden[] => (e?.in.length ? [{ id: '', plot: [], fences: [], strips: e.in, things: [] }] : []);
