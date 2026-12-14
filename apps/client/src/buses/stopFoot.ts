// Where a bus stop's sign and its name plate stand (buses/BusStops.tsx).
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { tileData } from '../world/tileIndex.ts';
import { heightAt } from '../world/terrain.ts';
import { standOn } from '../world/ground/standOn.ts';
import { tileMade } from '../world/ground/tops.ts';

/** A stop's sign: where (the map's, or one of our own: `own`). */
export type StopSign = { x: number; z: number; own: boolean };

/**
 * Where a stop's sign stands: the map's on the street surface its prop stands on (its `top`, set
 * where the tile is made: world/ground/tops.ts), our own pole on the solid ground there
 * (world/ground/standOn.ts). Not sure while the tile isn't made yet: then asked again.
 */
export function footOf(s: StopSign): { y: number; sure: boolean } | null {
    if (s.own) return standOn(s.x, s.z);
    const t0 = heightAt(s.x, s.z);
    if (t0 === null) return null;
    const c = tileOfWorld(s.x, s.z), t = tileData.get(tileId(c.tx, c.ty));
    const p = t?.props.find((q) => q.kind === 'bus_stop' && Math.abs(q.p[0] - s.x) < 0.05 && Math.abs(q.p[1] - s.z) < 0.05);
    if (!p) return { y: t0, sure: false };
    return { y: p.y ?? p.top ?? t0, sure: tileMade(t!) };
}

