// The houses on the light ground between the towns (apps/client/src/world/light/houses.ts): the region's
// OSM buildings outside the towns' boxes and tiles, within NEAR m of a road drawn out there (the far roads,
// far-roads.ts) or of the line, each in the far block its middle lies in. A house is a generated building
// (buildings.ts) without its base: the light ground's cell gives it its ground. Pure, deterministic.
import type { GenBuilding } from './buildings.ts';

/** How far from a road or the line a house is still taken (m). */
export const NEAR = 300;
/** A far block's side (m). */
export const BLOCK = 5000;

/** A house in a far block's file: id, kind, footprint and its box in dm, heights in dm, levels, roof, area. */
export type FarHouse = {
    i: string; k: string;
    /** footprint, x and z in dm by turns */
    p: number[];
    /** wall height, roof height (dm) */
    h: number; rh: number;
    l: number;
    /** roof shape */
    r: string;
    /** its box: middle x, z (dm), angle (1e-4 rad), length, width (dm) */
    o: [number, number, number, number, number];
    /** area (m², one decimal) and how much of its box it fills (rect, two decimals) */
    a: number; f: number;
    /** 1: its height is OSM's (or its levels'), not a default: the towns' house looks leave it as it is */
    s?: 1;
};

const dm = (v: number) => Math.round(v * 10);

/** Kinds that stand flat-roofed out there too: workshops, shops, schools, halls. */
const BOXES = new Set(['industrial', 'manufacture', 'warehouse', 'retail', 'commercial', 'supermarket', 'office', 'school', 'sports_hall', 'hangar', 'service', 'transportation', 'hospital', 'kindergarten']);
/** Larger than this (m²) a building whose kind says nothing ('yes') is a box. */
export const BOX_AREA = 1200;

/**
 * The roof of a house out there when OSM doesn't say (`tagged`: its roof:shape): in the countryside a
 * house, a barn and a shed have a pitched roof (gabled; wings.ts lays it over an L or a T), and only a
 * big box (a workshop, a shop, a school; anything over BOX_AREA) is flat. Pure.
 */
export function countryRoof(b: GenBuilding, tagged: boolean): GenBuilding {
    if (tagged) return b;
    if (BOXES.has(b.kind) || (b.kind === 'yes' && b.area > BOX_AREA)) return b.roof.shape === 'flat' ? b : { ...b, roof: { shape: 'flat', height: 0 } };
    if (b.roof.shape !== 'flat' && b.roof.height > 0) return b;
    const height = Math.round(Math.min(Math.max(b.obb.wid * 0.32, 1), 6) * 100) / 100;
    return { ...b, roof: { shape: 'gabled', height } };
}

export function farHouse(b: GenBuilding): FarHouse {
    const h: FarHouse = {
        i: b.id, k: b.kind, p: b.footprint.flatMap(([x, z]) => [dm(x), dm(z)]), h: dm(b.height), rh: dm(b.roof.height ?? 0), l: b.levels,
        r: b.roof.shape, o: [dm(b.obb.cx), dm(b.obb.cz), Math.round(b.obb.angle * 1e4), dm(b.obb.len), dm(b.obb.wid)],
        a: Math.round(b.area * 10) / 10, f: b.rect,
    };
    if (b.heightSource !== 'default') h.s = 1;
    return h;
}

/** Segments in a grid of buckets, to ask how near a point is to any of them. */
export class Near {
    private buckets = new Map<string, number[]>();
    private size: number;
    constructor(size = 100) { this.size = size; }
    add(ax: number, az: number, bx: number, bz: number) {
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (this.size / 2)));
        const seen = new Set<string>();
        for (let i = 0; i <= n; i++) {
            const k = `${Math.floor((ax + ((bx - ax) * i) / n) / this.size)}_${Math.floor((az + ((bz - az) * i) / n) / this.size)}`;
            if (seen.has(k)) continue;
            seen.add(k);
            let list = this.buckets.get(k);
            if (!list) this.buckets.set(k, (list = []));
            list.push(ax, az, bx, bz);
        }
    }
    /** Is (x, z) within r of a segment (r at most this.size * 2)? */
    within(x: number, z: number, r: number): boolean {
        const bx0 = Math.floor(x / this.size), bz0 = Math.floor(z / this.size), reach = Math.ceil(r / this.size);
        for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
            const s = this.buckets.get(`${bx0 + i}_${bz0 + j}`);
            if (!s) continue;
            for (let k = 0; k < s.length; k += 4) {
                const ax = s[k]!, az = s[k + 1]!, dx = s[k + 2]! - ax, dz = s[k + 3]! - az, l = dx * dx + dz * dz;
                const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
                if (Math.hypot(ax + t * dx - x, az + t * dz - z) <= r) return true;
            }
        }
        return false;
    }
}

/**
 * The houses of each far block (key `<bx>_<by>`), by id, from `buildings` (each once, the first seen
 * kept): those whose middle lies outside every town (`inTown`), in no town tile (`inTile`) and within
 * NEAR m of a road or the line (`near`).
 */
export function farHouses(buildings: Iterable<GenBuilding>, near: Near, inTown: (x: number, z: number) => boolean, inTile: (tx: number, ty: number) => boolean): Map<string, FarHouse[]> {
    const seen = new Set<string>(), blocks = new Map<string, FarHouse[]>();
    for (const b of buildings) {
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        const { cx: x, cz: z } = b.obb;
        if (inTown(x, z) || inTile(Math.floor(x / 250), Math.floor(-z / 250))) continue;
        if (!near.within(x, z, NEAR)) continue;
        const k = `${Math.floor(x / BLOCK)}_${Math.floor(-z / BLOCK)}`;
        let list = blocks.get(k);
        if (!list) blocks.set(k, (list = []));
        list.push(farHouse(b));
    }
    for (const list of blocks.values()) list.sort((p, q) => (p.i < q.i ? -1 : p.i > q.i ? 1 : 0));
    return blocks;
}
