// What the light ground (LightGround.tsx) shows, for the layers beyond it, the note and the probe: no
// three.js here, so those can read it without loading the drawing.
import { tileId } from '@elmhood/protocol';
import { LAKE_N, LIGHT } from './size.ts';
import { WADE } from '../water/lake.ts';
import type { LandingTile } from '../../map/landing.ts';
import type { Pasture } from './pastures.ts';

/** The cells drawn now, by tile id, and a number that changes whenever they do (for the far layer). */
export const light = { shown: new Set<string>(), version: 0, coming: 0, failed: 0, waitingForLine: false,
    /** the far blocks there are (far/index.json), once known: where light ground can be */
    far: null as Set<string> | null,
    /** the far blocks' version (their index's hash), for their files' names */
    farVersion: '' };

/** Is light ground drawn at world (x, z)? */
export const lightAt = (x: number, z: number) => light.shown.has(tileId(Math.floor(x / LIGHT), Math.floor(-z / LIGHT)));

/** Is there a far block under world (x, z)? Its ground is drawn out to the end of the view, light ground or not. */
export const farAt = (x: number, z: number) => !!light.far?.has(`f${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`);

/** The water of the cells shown (LightCell.water: its level by 10 m pixel, NaN none), by cell id. */
const lakes = new Map<string, Float32Array>();
/** Which of those pixels are the lake itself (LightCell.lake), by cell id. */
const masks = new Map<string, Uint8Array>();
export const setLake = (id: string, water: Float32Array | null, lake?: Uint8Array) => {
    if (water && water.some((v) => !Number.isNaN(v))) { lakes.set(id, water); if (lake) masks.set(id, lake); } else { lakes.delete(id); masks.delete(id); }
};

/** The towns' water (water/townWater.ts sets it): the level at (x, z) in a town tile's lakes, or null. */
export const townWater = { at: (_x: number, _z: number): number | null => null };

/** The water's level at (x, z): on the light ground shown, or in a town tile's lakes; null where there is none. */
export function waterAt(x: number, z: number): number | null {
    const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT), m = lakes.get(tileId(tx, ty));
    if (!m) return townWater.at(x, z);
    const i = Math.min(LAKE_N - 1, Math.floor((x - tx * LIGHT) / (LIGHT / LAKE_N))), j = Math.min(LAKE_N - 1, Math.floor((z + (ty + 1) * LIGHT) / (LIGHT / LAKE_N)));
    const l = m[j * LAKE_N + i]!;
    return Number.isNaN(l) ? null : l;
}

/** Is (x, z) in a lake itself? waterAt also answers on the banks round one, and on low land beside it. */
export function inLake(x: number, z: number): boolean {
    const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT), m = masks.get(tileId(tx, ty)), px = LIGHT / LAKE_N;
    return m ? m[Math.min(LAKE_N - 1, Math.floor((z + (ty + 1) * LIGHT) / px)) * LAKE_N + Math.min(LAKE_N - 1, Math.floor((x - tx * LIGHT) / px))] === 1 : townWater.at(x, z) !== null;
}

/** Is the water at (x, z) deeper than one wades (WADE) over the ground `ground` gives? Closed to the player:
 *  summer and winter alike (nobody can tell how thick the ice is). */
export function deepAt(x: number, z: number, ground: (x: number, z: number) => number | null): boolean {
    const l = waterAt(x, z), g = ground(x, z);
    return l != null && g != null && l - g > WADE;
}

/** What a landing must keep clear of in the cells shown (lightPlan.landingOf), by cell id. */
export const lightLanding = new Map<string, LandingTile>();
/** The pastures whose middle lies in a cell shown, by its id: what grazes in them is there with it (wildlife/). */
export const pastures = new Map<string, readonly Pasture[]>();

/** The nearest place to (x, z) where the water is no deeper than one wades, on the light ground shown, searched in
 *  rings 10 m apart out to `reach`; null when there is none (the cells aren't there). */
export function shoreNear(x: number, z: number, ground: (x: number, z: number) => number | null, reach = 1500): [number, number] | null {
    for (let r = 10; r <= reach; r += 10) {
        const steps = Math.max(8, Math.round((2 * Math.PI * r) / 10));
        let best: [number, number] | null = null;
        for (let k = 0; k < steps && !best; k++) {
            const a = (k / steps) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
            if (ground(px, pz) != null && !deepAt(px, pz, ground)) best = [px, pz];
        }
        if (best) return best;
    }
    return null;
}
