// Where no tall grass stands because of something laid on the ground while the game runs (a bus stop's strip, buses/StopPlaces.tsx): the masks of
// the fields (meadowPlan.ts) are made in the worker, which knows the roads and the houses and not this. meadow.ts asks, and again when `version` goes up.
// And no grass, leaves or snow inside a room one can walk into (hall/Halls.tsx): the worker knows a tile's own houses, not one of the next tile's
// that reaches in over the edge. scatter.ts asks.
import { lineDist, outsideDist } from '@elmhood/protocol';

type Line = { pts: readonly (readonly [number, number])[]; /** from its middle (m) */ off: number };
const lines = new Map<string, Line>(), rooms: (readonly (readonly [number, number])[])[] = [];
export const noGrass = {
    version: 0,
    put(key: string, line: Line) { lines.set(key, line); this.version++; },
    drop(key: string) { if (lines.delete(key)) this.version++; },
    /** Is there something laid within `r` m of (x, z)? */
    at(x: number, z: number, r: number): boolean {
        for (const { pts, off } of lines.values()) if (Math.abs(pts[0]![0] - x) < 40 && Math.abs(pts[0]![1] - z) < 40 && lineDist(pts, x, z) < off + r) return true;
        return false;
    },
    /** A room's floor (it stays: a room is always there). */
    room(floor: readonly (readonly [number, number])[]) { rooms.push(floor); this.version++; },
    /** Is (x, z) in a room, or within `r` m of one? */
    inRoom(x: number, z: number, r: number): boolean {
        return rooms.some((f) => Math.abs(f[0]![0] - x) < 100 && Math.abs(f[0]![1] - z) < 100 && outsideDist(f, x, z) <= r);
    },
};
