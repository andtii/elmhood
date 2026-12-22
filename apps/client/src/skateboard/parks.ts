// The town's skateparks (every tile's skate.ts) and the boards in their racks: which ids are boards
// and of which kind, for everybody's drawing; and, once a park has been made near the player
// (Park.tsx), its slab's height and what can be ridden and ground on it, for the riding (skater.ts).
import { circuit } from './circuit.ts';
import { rackPlaces, type Grindable, type Park, type Place, type Quarter } from './park.ts';
import type { BoardKind } from './kinds.ts';

const files = import.meta.glob<Park>('../../../../town/tiles/*/skate.ts', { eager: true, import: 'park' });
/** A park that belongs to a feature, not a tile (Paradisbacken's BMX rack): `src/<feature>/skate.ts`, found by path too. */
const ours = import.meta.glob<Park>('../*/skate.ts', { eager: true, import: 'park' });

/** `?skate=off` leaves the parks and boards out. */
export const SKATE_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('skate') === 'off';

export const PARKS: Park[] = SKATE_OFF ? [] : [...Object.values(files), ...Object.values(ours)].filter((p) => p && p.rack).map(circuit);

/** Every rack place in town, by id: the board that lives there. */
export const PLACES = new Map<number, Place & { park: string }>();
for (const p of PARKS) for (const pl of rackPlaces(p.rack)) PLACES.set(pl.id, { ...pl, park: p.id });

/** Is this bicycle id a board? (Boards ride on the bicycles' messages: protocol bikes.ts.) */
export const isBoardId = (id: number | undefined) => id !== undefined && PLACES.has(id);
export const boardKindOf = (id: number): BoardKind => PLACES.get(id)?.kind ?? 'skate';

/** A park made near the player: its slab's top at (x, z) (null off it), its quarters on their
 *  floors, its rails and ledges. */
export type Built = { park: Park; slab: (x: number, z: number) => number | null; quarters: { q: Quarter; floor: number }[]; rails: Grindable[] };
export const built = new Map<string, Built>();
/** How long making the last park took (ms), for `__elmhood.skate()`. */
export const making = { ms: 0, version: 0 };

/** The park whose slab (x, z) is on, and its height there. */
export function parkAt(x: number, z: number): { b: Built; y: number } | null {
    for (const b of built.values()) { const y = b.slab(x, z); if (y != null) return { b, y }; }
    return null;
}
