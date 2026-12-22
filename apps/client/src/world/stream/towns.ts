// Which town of the region the player is at, for what each town has of its own (its cars' road graph,
// its walking network, its addresses, its map): Älmhult ('') or a town of town/region.json by its key
// (its folder in town/areas/). A town's data is fetched only when the player comes within REACH of
// its box, so a player in Älmhult never downloads another town's; it is kept until they are LEAVE
// away, or nearer another town. One rule for all of them. Pure.

export type TownBox = { name: string; minX: number; maxX: number; minZ: number; maxZ: number };

/** Fetch a town's data within this many metres of its box ... */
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

/** A town nearer than the one we are on by this much (m) takes over at once. */
export const NEARER = 250;

/** The town whose data the player at (x, z) uses: the nearest town within REACH that has roads
 *  (`has`: the town has data of that kind); `current` instead while it is within LEAVE and no town is NEARER m nearer (so the edge
 *  between two towns, or Älmhult and a town, doesn't flap); else Älmhult (''). */
export function nearTown(towns: TownBox[], has: (key: string) => boolean, x: number, z: number, current: string): string {
    let best = '', bestD = Infinity, curD = Infinity;
    for (const t of towns) {
        const key = areaKey(t.name);
        if (!has(key)) continue;
        const d = boxDistance(t, x, z);
        if (key === current) curD = d;
        if (d <= REACH && d < bestD) { best = key; bestD = d; }
    }
    if (current !== '' && curD <= LEAVE && !(best !== current && bestD + NEARER < curD)) return current;
    return best;
}

/** The key of the town of the region whose box tile (tx, ty) lies in ('' for none: Älmhult's, or
 *  the country between), as the pipeline cuts them (tools/pipeline/src/town-tiles.ts), `home` left out. */
export function townOfTile(towns: TownBox[], tx: number, ty: number, size = 250, home = 'Älmhult'): string {
    for (const t of towns) {
        if (t.name === home) continue;
        const x0 = Math.floor(t.minX / size), x1 = Math.ceil(t.maxX / size) - 1, y0 = Math.floor(-t.maxZ / size), y1 = Math.ceil(-t.minZ / size) - 1;
        if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) return areaKey(t.name);
    }
    return '';
}

/** How far a place in tile (tx, ty) is from the middle of its town: the houses are older there (town-kit's villa-areas.ts). */
export function fromMiddle(towns: (TownBox & { x: number; z: number })[], tx: number, ty: number): (x: number, z: number) => number {
    const key = townOfTile(towns, tx, ty), t = towns.find((o) => areaKey(o.name) === key) ?? { x: 0, z: 0 };
    // (a village is all of one age sooner than a town)
    const wide = key ? 2.5 : 1;
    return (x, z) => Math.hypot(x - t.x, z - t.z) * wide;
}
