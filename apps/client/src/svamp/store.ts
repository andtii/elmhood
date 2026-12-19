// Mushroom picking on this page: the basket, the kronor and what has been bought (kept on this
// device, `elmhood:svamp`), whether the stall's prompt is up, and the short line at the top for a
// pick. Nothing is sent: everyone picks their own copy of the same mushrooms.
import { signal } from 'sigx';
import { loadJson, save as keep } from '../storage.ts';
import { readSave, type Save } from './basket.ts';

const KEY = 'elmhood:svamp';

export const svamp = signal({
    save: readSave(loadJson(KEY)),
    /** the stall is near enough to trade at (Stall.tsx) */
    near: false,
    /** a short line at the top: "Kantarell! 4/30"; until when (performance.now()) */
    line: '',
    lineUntil: 0,
    /** bumped when picks change, so the forest redraws what is left */
    version: 0,
});

/** X, the gamepad's RB or a tap on the prompt (Player.tsx sets it). */
export const svampPress = { pressed: false };

export function commit(next: Save) {
    svamp.save = next;
    svamp.version++;
    keep(KEY, JSON.stringify(next));
}

export function line(text: string, ms = 2200) { svamp.line = text; svamp.lineUntil = performance.now() + ms; }

/** The stall's prompt is up (the others give way). */
export const svampPromptShown = () => svamp.near;
