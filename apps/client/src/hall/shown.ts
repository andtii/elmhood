// Which rooms (room.ts) are drawn just now, for what others put in them: a game's table standing in a
// pub is neither drawn nor offered while its room isn't (seen from the street through dark panes, from
// behind the house, or from the floor above a cellar).
import { inHall } from './geom.ts';
import type { Hall } from './types.ts';

/** By hall name, whether the room that is its inside is drawn. */
const rooms = new Map<string, () => boolean>();

/** A room tells whether it is drawn; what comes back takes that back (not a later room's word). */
export function tellRoom(hall: string, shown: () => boolean): () => void {
    rooms.set(hall, shown);
    return () => { if (rooms.get(hall) === shown) rooms.delete(hall); };
}

/** Whether a thing at (x, y, z), y its floor, stands in a room that isn't drawn now. What stands
 *  in no hall, or in a hall without such a room, is never hidden. */
export function roomHides(halls: readonly Hall[], x: number, y: number, z: number): boolean {
    const h = halls.find((q) => inHall(q, x, y + 0.5, z));
    return !!h && rooms.get(h.name)?.() === false;
}

/** Whether the room that is hall `name`'s inside is drawn now: true when no room tells (nothing
 *  of it is hidden). For what a tile draws in it by itself, as Lokstallarna's furniture. */
export const roomShown = (name: string): boolean => rooms.get(name)?.() ?? true;
