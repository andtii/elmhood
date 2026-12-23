// The loose bins and crates moved out of the way: spawn.ts puts each by the middle of a house's wall towards the road, and knows of no door, no
// steps and no path there (what the streets' signs keep clear of is made from it, so it stays as it is). Here, where the tile's gardens and doors are
// known, one that stands before a door or a mailbox, on a door's steps, on a path or a drive or in a gate goes along its wall to the nearest place that is free,
// and is left out when there is none. In the tile worker (world/tileWork.ts), from the same data for everybody. Pure, tested on every tile.
import { FacadeStyle, buildingFacade, facadeStyle, frontDoor, stairDoors, type GenBuilding, type GenTile, type WayOut } from '@elmhood/town-kit';
import { inRing, segDist } from '@elmhood/protocol';
import type { Garden } from '../../world/gardens/plan.ts';
import type { Site } from '../../world/site.ts';
import { before, waysOut } from '../../world/waysOut.ts';
import { CLEAR, keepsOf, nearestEdge, spawnsFor, streetGround, type Spawn } from './spawn.ts';

/** Before a home's front door, its steps and the porch over them, and before any other door: so far out and so wide to each side (m). */
const HOME = { deep: 3.4, wide: 1.45 }, DOOR = { deep: 3, wide: 1.4 };
/** Before a mailbox, where the post stands (townsfolk/post.ts), and round the box (m). */
const MAIL = { deep: 1.2, wide: 0.45 };
/** It goes no farther along its wall than this (m), a step at a time. */
const FAR = 9, STEP = 0.4;
/** So far from a shop's door (`shops`), and from a sign (m). */
const SHOP = 2.5, SIGN = 0.4;

type Streets = { things?: readonly { k: string; p: [number, number] }[]; signs?: readonly { p: [number, number] }[] };
export type InTheWay = (x: number, z: number, r: number) => boolean;

/** Is something `r` round at (x, z) in the way of anybody on their way in or out of a house? */
export function inTheWay(t: Pick<GenTile, 'buildings'>, gardens: readonly Garden[], site: Site, hand: (id: string) => boolean, shops: readonly (readonly [number, number])[] = []): InTheWay {
    const strips = gardens.flatMap((g) => g.strips), planned = new Set(gardens.map((g) => g.id)), holes = gardens.flatMap((g) => g.doors ?? []);
    const doors: WayOut[] = gardens.flatMap((g) => (g.doors ?? []).flatMap(({ x, z, nx, nz }) => (nx === undefined ? [] : [{ x, z, nx, nz: nz!, ...HOME }])));
    for (const g of gardens) for (const q of g.things) if (q.kind === 'mailbox') doors.push({ x: q.x, z: q.z, nx: Math.sin(q.yaw), nz: Math.cos(q.yaw), ...MAIL });
    for (const b of t.buildings) if (!hand(b.id) && !planned.has(b.id)) doors.push(...doorsOf(b, site));
    return (x, z, r) => before(doors, x, z, r) || holes.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r) || strips.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + r) || shops.some((q) => Math.hypot(q[0] - x, q[1] - z) < SHOP + r);
}

/** The doors of a house without a garden of ours. */
function doorsOf(b: GenBuilding, site: Site): WayOut[] {
    const style = facadeStyle(b);
    if (style === FacadeStyle.Industrial) return waysOut(b, site);
    const how = site.door(b), f = buildingFacade(b, how);
    if (!f) return [];
    const d = style === FacadeStyle.Apartments ? stairDoors(b, f, how) : [frontDoor(b, f) ?? []].flat();
    return d.map(({ x, z, nx, nz }) => ({ x, z, nx, nz, ...DOOR }));
}

/** Tile `t`'s loose props, the bins and crates among them out of the way. One by a house made by hand is its tile's to put (`hand`). */
export function looseProps(t: GenTile, way: InTheWay, hand: (id: string) => boolean, streets: Streets = {}): Spawn[] {
    const keep = [...keepsOf(t, streets.things), ...(streets.signs ?? []).map((s) => ({ x: s.p[0], z: s.p[1], r: SIGN }))], ground = streetGround(t), put: Spawn[] = [], { minX, maxX, minZ, maxZ } = t.bounds;
    for (const s of spawnsFor(t, keepsOf(t, streets.things))) {
        if (s.kind !== 'bin' && s.kind !== 'crate') { put.push(s); continue; }
        const r = CLEAR[s.kind], near = t.buildings.map((b) => ({ b, e: nearestEdge(b.footprint, s.x, s.z) })).reduce((p, q) => (q.e.d < p.e.d ? q : p));
        if (s.kind === 'bin' && hand(near.b.id)) continue;
        const { d, at } = near.e, ux = -(s.z - at[1]) / (d || 1), uz = (s.x - at[0]) / (d || 1);
        const free = (x: number, z: number) => {
            if (way(x, z, r) || x < minX || x >= maxX || z <= minZ || z > maxZ) return false;
            if (x === s.x && z === s.z) return true;
            const q = ground.place([x, z]);
            return !!q && Math.hypot(q[0] - x, q[1] - z) < 0.05 && nearestEdge(near.b.footprint, x, z).d < d + 0.3 && !keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r) && !put.some((o) => Math.hypot(o.x - x, o.z - z) < 1)
                && t.buildings.every((b) => Math.abs(b.obb.cx - x) > b.obb.len + 2 || Math.abs(b.obb.cz - z) > b.obb.len + 2 || !inRing(b.footprint, x, z) && nearestEdge(b.footprint, x, z).d >= r) && !t.areas.some((a) => a.kind === 'water' && inRing(a.ring, x, z));
        };
        for (let k = 0; k <= FAR; k += STEP) {
            const side = [k, -k].find((a) => free(s.x + ux * a, s.z + uz * a));
            if (side === undefined) continue;
            put.push({ ...s, x: s.x + ux * side, z: s.z + uz * side });
            break;
        }
    }
    return put;
}
/** The loaded tiles' loose props, worked out in the tile worker. */
export const tileLoose = new Map<string, Spawn[]>();
