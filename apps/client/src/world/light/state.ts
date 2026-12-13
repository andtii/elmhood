// What the light ground (LightGround.tsx) shows, for the layers beyond it, the note and the probe: no
// three.js here, so those can read it without loading the drawing.
import { tileId } from '@elmhood/protocol';
import { LAKE_N, LIGHT } from './lightWork.ts';

/** The cells drawn now, by tile id, and a number that changes whenever they do (for the far layer). */
export const light = { shown: new Set<string>(), version: 0, coming: 0, failed: 0, waitingForLine: false };

/** Is light ground drawn at world (x, z)? */
export const lightAt = (x: number, z: number) => light.shown.has(tileId(Math.floor(x / LIGHT), Math.floor(-z / LIGHT)));

/** The lakes of the cells shown (LightCell.lake), by cell id: closed to the player for now. */
const lakes = new Map<string, Uint8Array>();
export const setLake = (id: string, lake: Uint8Array | null) => { if (lake && lake.some((v) => v)) lakes.set(id, lake); else lakes.delete(id); };

/** Is (x, z) in a lake of the light ground shown? */
export function lakeAt(x: number, z: number): boolean {
    const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT), m = lakes.get(tileId(tx, ty));
    if (!m) return false;
    const i = Math.min(LAKE_N - 1, Math.floor((x - tx * LIGHT) / (LIGHT / LAKE_N))), j = Math.min(LAKE_N - 1, Math.floor((z + (ty + 1) * LIGHT) / (LIGHT / LAKE_N)));
    return m[j * LAKE_N + i] === 1;
}
