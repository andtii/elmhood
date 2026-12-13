// The places of the region's towns beside Älmhult's (store.ts), pure.
import type { TownPlace } from '@elmhood/protocol';

/** Älmhult's places, then each town's in the order of their keys; a place in two lists (a town's box
 *  touching Älmhult's tiles) once, as Älmhult's has it. */
export function mergePlaces(own: readonly TownPlace[], towns: ReadonlyMap<string, readonly TownPlace[]>): TownPlace[] {
    const seen = new Set(own.map((p) => p.id)), out = [...own];
    for (const key of [...towns.keys()].sort()) for (const p of towns.get(key)!) if (!seen.has(p.id)) { seen.add(p.id); out.push(p); }
    return out;
}
