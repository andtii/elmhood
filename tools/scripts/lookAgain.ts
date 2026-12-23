// The homes nobody has seen that would be near copies of one over their tile's edge: a tile gives its houses their looks by itself (town-kit's villa-areas.ts)
// and knows nothing of the next one's. So the whole town's are looked at together, and of each such pair one takes the first other look that is like no
// neighbour's. As few as can be: nobody else changes. (In one tile too, where the other stands in a row, whose homes take no other look.) Two that were both seen are as they are, and so are two in rows.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NEIGHBOURS, TRIES, isHouse, nearCopy, type Again, type GenBuilding, type GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { buildingsAsLoaded, type Known } from '../../apps/client/src/world/asLoaded.ts';
import { genOf, seenOf, withGround } from './loadedTiles.ts';
import { meantAlike } from './townRules.ts';

type Tile = { t: GenTile; known: Known; homes: GenBuilding[] };
const all = new Map<string, Record<string, Again>>();
const xz = (b: GenBuilding) => [b.obb.cx, b.obb.cz] as const;

/** By tile: its homes that take another look, and which. */
export function lookAgain(root: string): Record<string, Again> {
    const had = all.get(root);
    if (had) return had;
    const out: Record<string, Record<string, number>> = {}, tiles = new Map<string, Tile>();
    all.set(root, out);
    const homesOf = (t: GenTile, known: Known, again?: Again) => buildingsAsLoaded(t, { ...known, again }).filter((b) => isHouse(b) && !known.hand(b.id));
    for (const id of readdirSync(join(root, 'town/tiles')).filter((d) => /^[+-]\d+_[+-]\d+$/.test(d)).sort()) {
        const gen = genOf(root, id);
        if (!gen) continue;
        const t = withGround(root, gen), known = seenOf(root, gen);
        tiles.set(id, { t, known, homes: homesOf(t, known) });
    }
    const said = (o: Tile, b: GenBuilding) => ({ row: b.row, seen: !!o.known.looks?.[b.id.split('~')[0]!] });
    /** Is `b` of tile `o` a near copy of a home round it? */
    const copies = (o: Tile, b: GenBuilding) => {
        const { bounds: q, tx, ty } = o.t, [x, z] = xz(b), at = [-1, 0, 1].filter((i) => (i < 0 ? x - q.minX : i ? q.maxX - x : 0) < NEIGHBOURS), up = [-1, 0, 1].filter((j) => (j < 0 ? q.maxZ - z : j ? z - q.minZ : 0) < NEIGHBOURS);
        return at.some((i) => up.some((j) => {
            const n = i || j ? tiles.get(tileId(tx + i, ty + j)) : o;
            return n?.homes.some((h) => h.id !== b.id && Math.hypot(h.obb.cx - x, h.obb.cz - z) < NEIGHBOURS && !meantAlike(said(o, b), said(n, h)) && nearCopy(b, h));
        }));
    };
    for (const [id, o] of tiles) for (const b of [...o.homes]) {
        // (the first of a pair that can; with its look changed the other is a copy no more)
        if (b.row || !copies(o, b)) continue;
        for (let k = 1; k < TRIES; k++) {
            const again = { ...out[id], [b.id]: k }, homes = homesOf(o.t, o.known, again), now = homes.find((h) => h.id === b.id)!;
            if (nearCopy(now, b) || copies(o, now)) continue;
            out[id] = again;
            o.homes = homes;
            break;
        }
    }
    return out;
}
