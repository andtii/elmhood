// What is around the player, from the loaded tiles' data (pure, tested): how much town, homes,
// woods and water there is within earshot. Cheap: each tile is boiled down once to a few arrays,
// and the player's surroundings are only looked at again after a few steps.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { isYoung } from '../world/nature/placement.ts';

export type Place = {
    /** big buildings (shops, flats, offices, works): the middle of town, 0..1 */
    town: number;
    /** small houses: a residential street, 0..1 */
    homes: number;
    /** trees in general, and forest trees alone, 0..1 */
    trees: number;
    woods: number;
    /** 1 at a shore, 0 from WATER_EAR metres off; and the way to the nearest water (unit x, z) */
    water: number;
    waterX: number;
    waterZ: number;
    /** 1 at the tracks, 0 from 45 m off */
    rails: number;
    /** inside a hall, 0 or 1 */
    hall: number;
    /** cars driving within earshot, 0..1 (townSounds.ts) */
    traffic: number;
};

export const nowhere = (): Place => ({ town: 0, homes: 0, trees: 0, woods: 0, water: 0, waterX: 0, waterZ: 0, rails: 0, hall: 0, traffic: 0 });

const TREE_EAR = 45, HOUSE_EAR = 90;
export const WATER_EAR = 70;
export const RAIL_EAR = 45;

/** A tile's trees, buildings and water as flat arrays. */
export type Sounding = {
    id: string;
    bounds: GenTile['bounds'];
    /** x, z, forest (1) or not (0), per tree */
    trees: Float32Array;
    nTrees: number;
    /** how many of the trees are forest trees */
    nForest: number;
    /** x, z, floor area (m²), per building */
    houses: Float32Array;
    water: XZ[][];
};

const cache = new WeakMap<GenTile, Sounding>();
export function sounding(t: GenTile): Sounding {
    let s = cache.get(t);
    if (s) return s;
    const grown = t.trees.filter((q) => !isYoung(q[3])), trees = new Float32Array(grown.length * 3);
    let nForest = 0;
    grown.forEach(([x, z, , hint], i) => {
        const f = hint?.[0] === 'f' ? 1 : 0;
        nForest += f;
        trees.set([x, z, f], i * 3);
    });
    const houses = new Float32Array(t.buildings.length * 3);
    t.buildings.forEach((b, i) => houses.set([b.obb.cx, b.obb.cz, b.area], i * 3));
    s = { id: t.id, bounds: t.bounds, trees, nTrees: grown.length, nForest, houses, water: t.areas.filter((a) => a.kind === 'water').map((a) => a.ring) };
    cache.set(t, s);
    return s;
}

/** Distance from (x, z) to a tile's square (0 inside). */
export function tileDist(b: GenTile['bounds'], x: number, z: number): number {
    return Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
}

/** Distance to a ring (0 inside it), and in `out` the nearest point. */
export function ringDist(ring: XZ[], x: number, z: number, out: { x: number; z: number }): number {
    let best = Infinity, inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j]!, [bx, bz] = ring[i]!;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const u = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
        const qx = ax + u * dx, qz = az + u * dz, d = Math.hypot(x - qx, z - qz);
        if (d < best) { best = d; out.x = qx; out.z = qz; }
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    if (inside) { out.x = x; out.z = z; return 0; }
    return best;
}

const q = { x: 0, z: 0 };

/** What is around (x, z). `railDist`: metres to the nearest track. Writes into `out`. */
export function sense(x: number, z: number, tiles: Iterable<Sounding>, railDist: number, inHall: boolean, out: Place): Place {
    let trees = 0, woods = 0, big = 0, small = 0, wd = WATER_EAR, wx = 0, wz = 0;
    for (const t of tiles) {
        if (tileDist(t.bounds, x, z) > HOUSE_EAR) continue;
        for (let i = 0; i < t.trees.length; i += 3) {
            const dx = t.trees[i]! - x, dz = t.trees[i + 1]! - z, d2 = dx * dx + dz * dz;
            if (d2 > TREE_EAR * TREE_EAR) continue;
            const w = 1 - Math.sqrt(d2) / TREE_EAR;
            trees += w;
            if (t.trees[i + 2]) woods += w;
        }
        for (let i = 0; i < t.houses.length; i += 3) {
            const d = Math.hypot(t.houses[i]! - x, t.houses[i + 1]! - z);
            if (d > HOUSE_EAR) continue;
            const a = t.houses[i + 2]!, w = 1 - d / HOUSE_EAR;
            if (a >= 300) big += w * Math.min(a, 2000); else if (a >= 60) small += w;
        }
        for (const ring of t.water) {
            const d = ringDist(ring, x, z, q);
            if (d < wd) { wd = d; wx = q.x - x; wz = q.z - z; }
        }
    }
    const l = Math.hypot(wx, wz) || 1;
    out.trees = Math.min(1, trees / 10);
    out.woods = Math.min(1, woods / 8);
    out.town = Math.min(1, big / 1200);
    out.homes = Math.min(1, small / 5);
    out.water = (1 - wd / WATER_EAR) ** 2;
    out.waterX = wx / l; out.waterZ = wz / l;
    out.rails = railDist < RAIL_EAR ? (1 - railDist / RAIL_EAR) ** 2 : 0;
    out.hall = inHall ? 1 : 0;
    return out;
}
