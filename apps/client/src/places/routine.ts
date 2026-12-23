// The town's everyday routine: wheelie bins put out by the road for collection, pavement boards
// out while a café or shop is open. Ordinary weeks only. Pure, tested; drawn by Routine.tsx.
import { onDeck } from '../world/gardens/deck.ts';
import { BUILT_UP_LAND, STREET, dayOff, onBuiltUp, isOpen, nearestOnSeg, streetEdges, type TownPlace, type TownTime, inRing } from '@elmhood/protocol';
import { isHouse as houseShaped, type GenBuilding, type GenTile } from '@elmhood/town-kit';
import type { Garden } from '../world/gardens/plan.ts';
import { distToLine } from '../world/nature/clearings.ts';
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
 *  when they are out. [x, z] and the way they face (`yaw` by the road, `homeYaw` by the house). */
export type Bins = { id: string; home: XZ; homeYaw: number; road: XZ; yaw: number; day: number; week: number; early: number };

const ONE_HOUSE = new Set(['house', 'detached', 'bungalow', 'semidetached_house', 'terrace']);
/** Is it somebody's house? Tagged as one, or what town-kit draws as a house (its look, size and
 *  place, with or without an address: the towns of the region have few). */
export const isHouse = (b: GenBuilding) => ONE_HOUSE.has(b.kind) || houseShaped(b);

const ROADS = new Set(['residential', 'tertiary', 'secondary', 'unclassified', 'living_street']);
/** So many homes in a hundred have their bins before the house, seen from the street: in the two tiles of Älmhult where bins were noted
 *  28 homes of 68 had any in sight, before the house or beside it (December 2026). */
const SHOWN = 25;
/** So many homes with a drive in a hundred have them at its mouth: on two of three villa streets looked at (#891, December 2026) that is where
 *  they stood, mostly in pairs; on the third none were seen. */
const BY_DRIVE = 65;
/** They stand elsewhere when that is no more than so much farther to the road, and so near the front door they are in the way (m). */
const ASIDE = 24, BY_DOOR = 4;
/** A house farther than this from the road has its bins collected elsewhere (m). */
const REACH = 28;

/** The point of a line nearest (x, z), and how far it is. */
function nearest(x: number, z: number, pts: XZ[], closed: boolean) {
    let d = Infinity, at: XZ = [x, z];
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
        const n = nearestOnSeg(x, z, pts[i], pts[(i + 1) % pts.length]);
        if (n.d < d) { d = n.d; at = n.q; }
    }
    return { d, at };
}

/** The two stand so far to each side of their place, and each is so wide from its middle (m). */
export const APART = 0.38;
const HALF = 0.32;

/** The loaded tiles' bins, worked out in the tile worker (world/tileWork.ts). */
export const tileBins = new Map<string, Bins[]>();

/** Where a tile's houses have their bins: clear of drives, paths and doors (`gardens`: the tile's), by the wall towards the road
 *  when there is room, or where they were seen. None for a house with no such place. */
export function binsOf(tile: Pick<GenTile, 'buildings' | 'roads' | 'areas'>, gardens: readonly Garden[] = []): Bins[] {
    const out: Bins[] = [], built = tile.areas.filter((a) => BUILT_UP_LAND.has(a.kind));
    const roads = tile.roads.filter((r) => ROADS.has(r.kind) && !r.bridge && !r.tunnel).map((r) => {
        const pave = streetEdges(r, onBuiltUp(r.pts, ([x, z]) => built.some((a) => inRing(a.ring, x, z)))).pave;
        // off the carriageway and the pavement, where nobody walks into them
        return { pts: r.pts, edge: r.width / 2 + (pave ? STREET.kerb + STREET.pavement : 0) + 0.5 };
    });
    const blocked = (x: number, z: number) => tile.buildings.some((b) => inRing(b.footprint, x, z));
    const strips = gardens.flatMap((g) => g.strips), doors = gardens.flatMap((g) => g.doors ?? []), own = new Map(gardens.map((g) => [g.id, g]));
    /** Is there room for both at (x, z), side by side along (ux, uz)? */
    const room = (x: number, z: number, ux: number, uz: number, g: Garden | undefined, fences: boolean) => [-APART, APART].every((s) => {
        const p: XZ = [x + ux * s, z + uz * s];
        return !blocked(...p) && !g?.decks?.some((d) => onDeck(d, p, HALF)) && !strips.some((q) => distToLine(p, [q.a, q.b]) < q.w / 2 + HALF) && !doors.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < q.r + HALF)
            && !g?.things.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < (q.kind === 'car' ? 2 : 0.4) + HALF
                // (nor before a mailbox: the post comes there)
                || q.kind === 'mailbox' && Math.hypot(q.x + Math.sin(q.yaw) * 0.7 - p[0], q.z + Math.cos(q.yaw) * 0.7 - p[1]) < 0.35 + HALF) && !(fences && g?.fences.some((f) => distToLine(p, f.pts) < 0.3 + HALF));
    });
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
        const g = own.get(b.id), by = (k: number): XZ => [spot![0] + ux * edge - uz * k, spot![1] + uz * edge + ux * k];
        // (a little farther along the road where a drive is in the way; before a hedge if it must be)
        const along = Array.from({ length: 29 }, (_, i) => side + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5), at = [true, false].flatMap((f) => along.find((k) => room(...by(k), -uz, ux, g, f)) ?? [])[0];
        if (at === undefined) continue;
        const road = by(at), wall = nearest(...by(side), b.footprint, true);
        if (wall.d < 1.5) continue;
        const seen = g?.things.find((x) => x.kind === 'bins');
        let home: XZ | null = seen ? [seen.x, seen.z] : null, homeYaw = seen?.yaw ?? 0, near = Infinity;
        // the place by a wall nearest the road, their backs to it: round the corner as a rule, and before the house not by its door
        const shown = (h >>> 16) % 100 < SHOWN, door = g?.doors?.[0];
        // most of those with a drive have them beside it, out by the street
        const drive = !home && (h >>> 12) % 100 < BY_DRIVE ? g?.strips.find((q) => q.kind === 'drive') : undefined;
        if (drive) {
            const L = Math.hypot(drive.b[0] - drive.a[0], drive.b[1] - drive.a[1]) || 1, vx = (drive.b[0] - drive.a[0]) / L, vz = (drive.b[1] - drive.a[1]) / L;
            for (let k = 0.6; !home && k < Math.min(5, L - 1); k += 0.3) for (const s of h % 2 ? [1, -1] : [-1, 1]) {
                const o = s * (drive.w / 2 + HALF + 0.15), x = drive.b[0] - vx * k - vz * o, z = drive.b[1] - vz * k + vx * o;
                if (home || roads.some((r) => distToLine([x, z], r.pts) < r.edge + 0.2) || !room(x, z, vx, vz, g, true)) continue;
                home = [x, z]; homeYaw = Math.atan2(vz * s, -vx * s);
            }
        }
        if (!home) for (let i = 0; i < b.footprint.length; i++) {
            const p = b.footprint[i], q = b.footprint[(i + 1) % b.footprint.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), vx = (q[0] - p[0]) / L, vz = (q[1] - p[1]) / L;
            const s = inRing(b.footprint, (p[0] + q[0]) / 2 - vz * 0.05, (p[1] + q[1]) / 2 + vx * 0.05) ? -1 : 1, nx = -vz * s, nz = vx * s;
            for (let k = 0.8; k <= L - 0.8; k += 0.4) {
                const x = p[0] + vx * k + nx * 0.6, z = p[1] + vz * k + nz * 0.6, before = -nx * ux - nz * uz > 0.5, byDoor = door && Math.hypot(x - door.x, z - door.z) < BY_DOOR;
                const d = Math.hypot(x - road[0], z - road[1]) + (before && !shown ? ASIDE : 0) + (before && byDoor ? ASIDE / 2 : 0);
                if (d < near && room(x, z, vx, vz, g, true)) { near = d; home = [x, z]; homeYaw = Math.atan2(nx, nz); }
            }
        }
        if (!home) continue;
        // one day for a whole neighbourhood (500 m squares), weeks alternating
        const block = hash(`${Math.floor(cx / 500)},${Math.floor(cz / 500)}`);
        out.push({ id: b.id, home, homeYaw, road, yaw: Math.atan2(-ux, -uz), day: block % 5, week: (block >>> 8) % 2, early: ((h >>> 8) % 100) / 100 });
    }
    return out;
}

/**
 * Is a house's bin (0 or 1) out by the road? They are collected every other week, the two in
 * turn: out the evening before, home again in the afternoon. None when that is a day off: no truck comes. `date`: YYYY-MM-DD, `hour`: 0..24.
 */
export function binOut(b: Bins, bin: 0 | 1, date: string, hour: number): boolean {
    const day = Math.floor(Date.parse(date) / DAY) + 3;           // 0 on a Monday
    const of = b.day + 7 * ((b.week + bin) % 2), h = (((day - of) * 24 + hour) % 336 + 336) % 336;   // hours since the collection day began
    if (h < 336 - 6 + b.early * 3 && h >= 14 + b.early * 4) return false;
    // (the day they are collected: today, or tomorrow)
    return !dayOff(day - 3 + (h < 14 + b.early * 4 ? 0 : 1));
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
