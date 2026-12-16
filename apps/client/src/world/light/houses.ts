// The houses on the light ground between the towns: the region's OSM buildings near a road or the line
// (town/far/h<bx>_<by>.json, tools/pipeline/src/build-far-houses.ts), each drawn by the cell its middle lies
// in, standing on that cell's ground, in the countryside's look (town-kit country-look.ts). A house is left
// out where it would stand on a road, the track's bed, a bridge's bank, in a lake or on a site's pad; trees
// are kept off every house of the file. Pure, without three (lightWork.ts imports it, and the pipeline's tests
// lightWork.ts): the light worker runs it, so every player sees the same. Standing them up is houseBuild.ts.
import { outsideDist } from '../../../../../packages/protocol/src/segment.ts';
import type { Site } from './sites.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

/** A house in a far block's file (tools/pipeline/src/far-houses.ts): lengths in dm. */
export type FarHouse = {
    i: string; k: string; p: number[]; h: number; rh: number; l: number; r: string;
    o: [number, number, number, number, number]; a: number; f: number; s?: 1;
};

/** A cell side (m), as lightWork.ts's LIGHT. */
const CELL = 250;
/** How far from a house's walls trees stand back (m). */
export const TREE_ROOM = 2;

/** The footprint of a house (world, m). */
export const ringOf = (h: FarHouse): [number, number][] => { const o: [number, number][] = []; for (let k = 0; k + 1 < h.p.length; k += 2) o.push([h.p[k]! / 10, h.p[k + 1]! / 10]); return o; };

/** The cell (tx, ty) that draws house h: the one its middle lies in. */
export const houseCell = (h: FarHouse) => ({ tx: Math.floor(h.o[0] / 10 / CELL), ty: Math.floor(-h.o[1] / 10 / CELL) });

/** The houses of `all` whose footprint, with TREE_ROOM round it, reaches into cell (tx, ty). */
export function housesNear(all: readonly FarHouse[], tx: number, ty: number, margin = TREE_ROOM): FarHouse[] {
    const x0 = tx * CELL - margin, x1 = (tx + 1) * CELL + margin, z0 = -(ty + 1) * CELL - margin, z1 = -ty * CELL + margin;
    return all.filter((h) => {
        for (let k = 0; k + 1 < h.p.length; k += 2) { const x = h.p[k]! / 10, z = h.p[k + 1]! / 10; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true; }
        return false;
    });
}

/** Points along a footprint: its corners and every ~2 m of each wall, and its middle. */
export function samples(ring: [number, number][]): [number, number][] {
    const out: [number, number][] = [];
    let cx = 0, cz = 0;
    for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i]!, [bx, bz] = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
        for (let j = 0; j < n; j++) out.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
        cx += ax; cz += az;
    }
    out.push([cx / ring.length, cz / ring.length]);
    return out;
}

/** What a cell knows of what a house may not stand on (lightWork.ts gives them). */
export type Keep = {
    /** the ground there, as the cell's vertices have it */
    ground(x: number, z: number): number;
    road(x: number, z: number): boolean;
    rail(x: number, z: number): boolean;
    bank(x: number, z: number): boolean;
    lake(x: number, z: number): boolean;
    sites: Site[];
};

/** Why house h can't stand where it is ('' if it can). */
export function blocked(ring: [number, number][], keep: Keep): string {
    for (const [x, z] of samples(ring)) {
        if (keep.road(x, z)) return 'road';
        if (keep.rail(x, z)) return 'rail';
        if (keep.bank(x, z)) return 'bank';
        if (keep.lake(x, z)) return 'lake';
        for (const s of keep.sites) {
            for (const p of s.pads) if (outsideDist(p.ring, x, z) < (p.ease ?? 6)) return 'site';
            // a site's clear rings too: a building it draws on the land itself, without a pad, takes the house's place
            for (const r of s.clear ?? []) if (inRing(r, x, z)) return 'site';
        }
    }
    return '';
}

/** Is (x, z) on a house of `near`, or within TREE_ROOM of one? (no tree there) */
export function onHouse(near: readonly FarHouse[], rings: Map<FarHouse, [number, number][]>, x: number, z: number): boolean {
    for (const h of near) {
        let r = rings.get(h);
        if (!r) rings.set(h, (r = ringOf(h)));
        if (outsideDist(r, x, z) < TREE_ROOM) return true;
    }
    return false;
}
