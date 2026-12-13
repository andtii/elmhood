// What the light ground (LightGround.tsx) shows, for the layers beyond it, the note and the probe: no
// three.js here, so those can read it without loading the drawing.
import { tileId } from '@elmhood/protocol';
import { LIGHT } from './lightWork.ts';

/** The cells drawn now, by tile id, and a number that changes whenever they do (for the far layer). */
export const light = { shown: new Set<string>(), version: 0, coming: 0, failed: 0, waitingForLine: false };

/** Is light ground drawn at world (x, z)? */
export const lightAt = (x: number, z: number) => light.shown.has(tileId(Math.floor(x / LIGHT), Math.floor(-z / LIGHT)));
