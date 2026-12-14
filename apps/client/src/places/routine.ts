// The town's everyday routine: wheelie bins put out by the road for collection, pavement boards
// out while a café or shop is open. Ordinary weeks only. Pure, tested; drawn by Routine.tsx.
import { BUILT_UP_LAND, STREET, isOpen, streetEdges, type TownPlace, type TownTime } from '@elmhood/protocol';
import { isHouse as houseShaped, type GenBuilding, type GenTile } from '@elmhood/town-kit';
import type { Front, XZ } from './fronts.ts';

const DAY = 86_400_000;

export function hash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
}

/** A fish van: a fish seller that stands in no building (a van in a car park while it is open), in any town. */
export const isFishVan = (p: TownPlace) => p.type === 'seafood' && !p.b;
/** A library with a door, where the book return stands. */
export const isLibrary = (p: TownPlace) => p.type === 'library' && !!p.door;

// ---------- wheelie bins ----------

/** A house's two bins (each with four compartments, as in Älmhult): by the house, and by the road
 *  when they are out. [x, z] and the way they face (yaw). */
export type Bins = { id: string; home: XZ; road: XZ; yaw: number; day: number; week: number; early: number };

const ONE_HOUSE = new Set(['house', 'detached', 'bungalow', 'semidetached_house', 'terrace']);
/** Is it somebody's house? Tagged as one, or what town-kit draws as a house (its look, size and
 *  place, with or without an address: the towns of the region have few). */
export const isHouse = (b: GenBuilding) => ONE_HOUSE.has(b.kind) || houseShaped(b);

const ROADS = new Set(['residential', 'tertiary', 'secondary', 'unclassified', 'living_street']);
/** A house farther than this from the road has its bins collected elsewhere (m). */
const REACH = 28;

function inRing(x: number, z: number, ring: XZ[]): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[j];
        if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    return inside;
}

/** The point of a line nearest (x, z), and how far it is. */
function nearest(x: number, z: number, pts: XZ[], closed: boolean) {
    let d = Infinity, at: XZ = [x, z];
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], dx = bx - ax, dz = bz - az;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const px = ax + u * dx, pz = az + u * dz, e = Math.hypot(x - px, z - pz);
        if (e < d) { d = e; at = [px, pz]; }
    }
    return { d, at };
}

/** Where a tile's houses have their bins. */
export function binsOf(tile: Pick<GenTile, 'buildings' | 'roads' | 'areas'>): Bins[] {
    const out: Bins[] = [], built = tile.areas.filter((a) => BUILT_UP_LAND.has(a.kind));
    const roads = tile.roads.filter((r) => ROADS.has(r.kind) && !r.bridge && !r.tunnel).map((r) => {
        const mid = r.pts[r.pts.length >> 1], pave = streetEdges(r, built.some((a) => inRing(mid[0], mid[1], a.ring))).pave;
        // off the carriageway and the pavement, where nobody walks into them
        return { pts: r.pts, edge: r.width / 2 + (pave ? STREET.kerb + STREET.pavement : 0) + 0.5 };
    });
    const blocked = (x: number, z: number) => tile.buildings.some((b) => inRing(x, z, b.footprint));
    for (const b of tile.buildings) {
        if (!isHouse(b)) continue;
        const { cx, cz } = b.obb;
        let best = REACH, spot: XZ | null = null, edge = 0;
        for (const r of roads) {
            const n = nearest(cx, cz, r.pts, false);
            if (n.d - r.edge < best) { best = n.d - r.edge; spot = n.at; edge = r.edge; }
        }
        if (!spot) continue;
        const l = Math.hypot(cx - spot[0], cz - spot[1]);
        if (l < edge + 2) continue;                              // the house stands at the road itself
        const ux = (cx - spot[0]) / l, uz = (cz - spot[1]) / l;   // from the road to the house
        const h = hash(b.id), side = ((h % 100) / 100 - 0.5) * 4;   // a little to one side of the gate
        const road: XZ = [spot[0] + ux * edge - uz * side, spot[1] + uz * edge + ux * side];
        const wall = nearest(road[0], road[1], b.footprint, true).at, k = Math.hypot(road[0] - wall[0], road[1] - wall[1]) || 1;
        if (k < 1.5) continue;
        const home: XZ = [wall[0] + ((road[0] - wall[0]) / k) * 0.6, wall[1] + ((road[1] - wall[1]) / k) * 0.6];
        if (blocked(...road) || blocked(...home)) continue;
        // one day for a whole neighbourhood (500 m squares), weeks alternating
        const block = hash(`${Math.floor(cx / 500)},${Math.floor(cz / 500)}`);
        out.push({ id: b.id, home, road, yaw: Math.atan2(-ux, -uz), day: block % 5, week: (block >>> 8) % 2, early: ((h >>> 8) % 100) / 100 });
    }
    return out;
}

/**
 * Is a house's bin (0 or 1) out by the road? They are collected every other week, the two in
 * turn: out the evening before, home again in the afternoon. `date`: YYYY-MM-DD, `hour`: 0..24.
 */
export function binOut(b: Bins, bin: 0 | 1, date: string, hour: number): boolean {
    const day = Math.floor(Date.parse(date) / DAY) + 3;           // 0 on a Monday
    const of = b.day + 7 * ((b.week + bin) % 2), h = (((day - of) * 24 + hour) % 336 + 336) % 336;   // hours since the collection day began
    return h >= 336 - 6 + b.early * 3 || h < 14 + b.early * 4;
}

// ---------- pavement boards ----------

export type BoardText = 'lunch' | 'fika' | 'in';

/** What the board outside a shop says now, or null: none out. */
export function boardOf(p: Front, t: TownTime): BoardText | null {
    const eats = p.kind === 'cafe' || p.kind === 'restaurant' || p.kind === 'fastfood';
    if (!eats && !((p.kind === 'shop' || p.kind === 'hair') && hash(p.id) % 5 < 2)) return null;
    if (!isOpen(p, t)) return null;
    if (p.kind !== 'cafe' && eats) return t.day < 5 && t.min >= 10 * 60 + 30 && t.min < 14 * 60 ? 'lunch' : 'in';
    return eats ? 'fika' : 'in';
}
