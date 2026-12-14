// The town map zoomed out past a town's edge: the region round Älmhult (town/region.json), one small
// picture of it (tools/scripts/regionmap.ts), the towns' names on it, and each built town's own map
// over it when zoomed in on that town. Pure, tested (region.test.ts).
import { visible, type Bounds, type MapView } from './view.ts';

export type RegionTown = { name: string; x: number; z: number; minX: number; maxX: number; minZ: number; maxZ: number };

/** Closer than this (px per metre) a town's own map is drawn over the region's picture (and fetched): the region's pixels are 3 px on the screen there. */
export const TOWN_FROM = 0.06;
/** Farther out than this the towns' names stand on the map (closer, the town's own labels do). */
export const NAMES_UNTIL = 0.2;

const overlaps = (a: Bounds, b: Bounds) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const inside = (b: Bounds, x: number, z: number) => x >= b.minX && x < b.maxX && z >= b.minZ && z < b.maxZ;

/** Does the screen show anything beyond `home` (the map the player has)? Then the region's picture is wanted. */
export function beyond(v: MapView, home: Bounds): boolean {
    const s = visible(v);
    return s.minX < home.minX || s.maxX > home.maxX || s.minZ < home.minZ || s.maxZ > home.maxZ;
}

/**
 * The built towns whose own map is wanted now, the same for every town (the player's own too): once
 * zoomed in (TOWN_FROM) on one in the middle half of the screen it is fetched (`fetch`); one that has
 * been is drawn wherever it is on the screen at that zoom (`draw`, given what is `loaded`). `whole`: any
 * town on the screen is fetched (zoomed in so far the region's own levels would be blown up there).
 */
export function townsShown(v: MapView, towns: { key: string; b: Bounds }[], loaded: (key: string) => boolean = () => false, whole = false): { fetch: string[]; draw: string[] } {
    if (v.scale < TOWN_FROM) return { fetch: [], draw: [] };
    const s = visible(v), qx = whole ? 0 : (s.maxX - s.minX) / 4, qz = whole ? 0 : (s.maxZ - s.minZ) / 4;
    const mid = { minX: s.minX + qx, maxX: s.maxX - qx, minZ: s.minZ + qz, maxZ: s.maxZ - qz };
    return {
        fetch: towns.filter((t) => overlaps(mid, t.b)).map((t) => t.key),
        draw: towns.filter((t) => overlaps(s, t.b) && (loaded(t.key) || overlaps(mid, t.b))).map((t) => t.key),
    };
}

/** May one jump to (x, z)? Only where there is ground: inside a built town's map (`ground`), or where
 *  `also` says there is (the light ground between the towns). */
export function jumpable(x: number, z: number, ground: Bounds[], also: (x: number, z: number) => boolean = () => false): boolean {
    return ground.some((b) => inside(b, x, z)) || also(x, z);
}

/** The town whose name (at its middle, x and z) is within `r` px of screen point (sx, sy), or null. */
export function townNear<T extends { x: number; z: number }>(towns: T[], at: (x: number, z: number) => [number, number], sx: number, sy: number, r: number): T | null {
    let best: T | null = null, bd = r * r;
    for (const t of towns) {
        const [x, y] = at(t.x, t.z), d = (x - sx) ** 2 + (y - sy) ** 2;
        if (d <= bd) { bd = d; best = t; }
    }
    return best;
}

/** The point `s` metres along a polyline [x, z, x, z, …] (clamped to its ends). */
export function along(pts: readonly number[], s: number): [number, number] {
    if (pts.length < 4) return [pts[0] ?? 0, pts[1] ?? 0];
    let left = Math.max(0, s);
    for (let i = 2; i < pts.length; i += 2) {
        const ax = pts[i - 2]!, az = pts[i - 1]!, bx = pts[i]!, bz = pts[i + 1]!, d = Math.hypot(bx - ax, bz - az);
        if (left <= d && d > 0) return [ax + ((bx - ax) * left) / d, az + ((bz - az) * left) / d];
        left -= d;
    }
    return [pts[pts.length - 2]!, pts[pts.length - 1]!];
}

/** Where a train `s` metres from Älmhult's station along the line (north positive) is. */
export function onTheLine(line: { n: readonly number[]; s: readonly number[] }, s: number): [number, number] {
    return s >= 0 ? along(line.n, s) : along(line.s, -s);
}

/** The map's title: the town the middle of the screen is in, else the region's. */
export function titleAt<T extends RegionTown>(towns: T[], x: number, z: number, region = 'Trakten runt Älmhult'): string {
    return towns.find((t) => inside(t, x, z))?.name ?? region;
}

/** After a failed fetch (a town's map, the region's pictures) it is asked for again this long after (ms). */
export const RETRY = 10_000;

/** May what failed at `failedAt` (performance.now(); 0: never failed) be fetched again at `now`? */
export const mayRetry = (failedAt: number, now: number) => failedAt <= 0 || now - failedAt >= RETRY;

/**
 * What a tap on the map at world (x, z) selects (people and game boards come first, in Map.tsx): the
 * tapped spot when it is in a built town (`ground`); else, near a town's name (`name`), that town's
 * middle when it is built, or that it isn't; else that there is no ground there.
 */
export function tapAt(x: number, z: number, ground: Bounds[], name: { name: string; x: number; z: number; built: boolean } | null, also: (x: number, z: number) => boolean = () => false):
    { kind: 'spot'; x: number; z: number } | { kind: 'away'; x: number; z: number; name?: string } {
    if (jumpable(x, z, ground, also)) return { kind: 'spot', x, z };
    if (name?.built) return { kind: 'spot', x: name.x, z: name.z };
    if (name) return { kind: 'away', x: name.x, z: name.z, name: name.name };
    return { kind: 'away', x, z };
}
