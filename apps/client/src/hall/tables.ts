// A game's table standing in a hall (pool, shuffleboard): on the hall's own floor. A table that names
// its hall (`hall` in its tile's games.json) goes where that floor is, so it follows when the ground
// under the house, and the house with it, is moved. The height written beside it counts until the
// hall's tile is here; a table that names no hall stands at its written height.
import type { Board, BoardTable } from '@elmhood/protocol';
import { tableOf } from '../pool/frame.ts';
import { loadedHalls } from './found.ts';
import type { Hall } from './types.ts';

/** A board's table with the floor it stands on among these halls (pure, tested). */
export function tableIn(b: Board, halls: readonly Pick<Hall, 'id' | 'floorY'>[]): BoardTable {
    const t = tableOf(b);
    const h = t.hall ? halls.find((q) => q.id === t.hall) : undefined;
    return !h || h.floorY === t.y ? t : { ...t, y: h.floorY };
}

/** A board's table where it stands now. */
export const tableHere = (b: Board): BoardTable => (b.table?.hall ? tableIn(b, loadedHalls()) : tableOf(b));
