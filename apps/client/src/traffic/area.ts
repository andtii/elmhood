// Which road graph the cars near the player drive on: Älmhult's (town/roads.gen.json, key '') or a
// town of the region's (town/areas/<key>/roads.gen.json). A town's graph is fetched only when the
// player comes within REACH of its box (town/region.json), so a player in Älmhult never downloads
// another town's roads; it is kept until they are LEAVE away. Pure.

export type TownBox = { name: string; minX: number; maxX: number; minZ: number; maxZ: number };

/** Fetch a town's roads within this many metres of its box ... */
export const REACH = 2000;
/** ... and let it go beyond this many (no flapping at the edge). */
export const LEAVE = 2500;

/** A town's key, as its folder in town/areas/ (Diö -> dio; the pipeline's area.ts). */
export const areaKey = (name: string) => name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');

/** Metres from (x, z) to the box (0 inside). */
export function boxDistance(b: TownBox, x: number, z: number): number {
    const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    return Math.hypot(dx, dz);
}

/** The area whose cars the player at (x, z) sees: `current` while within LEAVE of it, else the
 *  nearest town within REACH that has roads (`has`), else Älmhult (''). */
export function trafficArea(towns: TownBox[], has: (key: string) => boolean, x: number, z: number, current: string): string {
    let best = '', bestD = Infinity;
    for (const t of towns) {
        const key = areaKey(t.name);
        if (!has(key)) continue;
        const d = boxDistance(t, x, z);
        if (key === current && d <= LEAVE) return current;
        if (d <= REACH && d < bestD) { best = key; bestD = d; }
    }
    return best;
}
