// The towns one can go to from the map: Älmhult and the region's towns that are built (they have
// data of their own in town/areas/<key>/), each at its middle (town/region.json: its station). Pure.
import { areaKey, type TownBox } from '../world/stream/towns.ts';

export type Place = { name: string; x: number; z: number };

/** The towns built (`built(key)`), Älmhult first, then the nearest to (x, z) first. */
export function townsToGo(towns: (TownBox & { x: number; z: number })[], built: (key: string) => boolean, x: number, z: number, home = 'Älmhult'): Place[] {
    const list = towns.filter((t) => t.name === home || built(areaKey(t.name))).map((t) => ({ name: t.name, x: t.x, z: t.z }));
    const d = (p: Place) => Math.hypot(p.x - x, p.z - z);
    return list.sort((a, b) => (a.name === home ? -1 : b.name === home ? 1 : d(a) - d(b)));
}
