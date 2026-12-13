// How far the nearest track is, for the rails' layer (sense.ts): Älmhult's tracks, the tracks of the
// town the player is in (world/rail/towns.ts) and the line between the towns (trains/lineGraph.ts).
import { nearestTrack, rail, type RailData } from '../world/rail/railData.ts';
import { townRailOf } from '../world/rail/towns.ts';
import { lineGraph } from '../trains/lineGraph.ts';
import { tileOfWorld } from '@elmhood/protocol';

/** The nearest track within `max` m on any of `graphs` (pure); Infinity when there is none. */
export function trackDist(x: number, z: number, max: number, graphs: readonly (RailData | null | undefined)[]): number {
    let d = Infinity;
    for (const g of graphs) if (g) d = Math.min(d, nearestTrack(x, z, max, undefined, g)?.d ?? Infinity);
    return d;
}

/** The track graphs there are at (x, z) on this client. */
export function graphsAt(x: number, z: number): (RailData | null)[] {
    const t = tileOfWorld(x, z);
    return [rail, townRailOf(t.tx, t.ty), lineGraph.data];
}
