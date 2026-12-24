// The arcade's state, shared by the layer (Arcade.tsx), the HUD (ArcadeHud.tsx) and the player
// (Player.tsx): the machine in reach, the one being played, best scores on this device.
import { signal } from 'sigx';
import { loadJson, saveJson } from '../storage.ts';
import type { ArcadeOutMsg } from '../../../../packages/protocol/src/arcade.ts';
import { myTurn } from '../hud/xTurn.ts';

export const arcadeUi = signal({
    /** the machine X starts (its id) and its game, '' when none is in reach */
    near: '',
    game: '',
    /** its game's name and tag, for the prompt */
    title: '',
    tag: '',
    /** the full-screen game is open: the player stands still, keys go to the game */
    open: false,
    /** inside an arcade (its `near` circle) */
    inside: false,
    /** bumped when a best score changes, so the wall screens redraw */
    best: 0,
});

/** The machine in reach: its id among all arcades' (`<arcade>:<machine>`), where it stands, how
 *  many seats it has (more than one: players at it play together, arcade.ts in the protocol). */
export const arcadeSpot = { machine: '', x: 0, z: 0, seats: 1 };

/** The server's arcade messages (net.ts hands them on), for the machine being played, and whether there is a connection. */
export const arcadeLink: { onMsg: ((m: ArcadeOutMsg) => void) | null; onLine: ((up: boolean) => void) | null } = { onMsg: null, onLine: null };

/** X, the gamepad's RB or a tap on the prompt. */
export const arcadePress = { pressed: false };

/** The arcade prompt is up (the chat's waits for it). */
export const arcadePromptShown = () => myTurn('arcade') || arcadeUi.open;

const KEY = 'elmhood:arcade-best';
export type Best = { score: number; name: string; at: number };

/** This device's best score per game. */
export function bests(): Record<string, Best> {
    const v = loadJson(KEY);
    return v && typeof v === 'object' ? (v as Record<string, Best>) : {};
}
/** Keeps a score if it beats this device's best; true when it did. */
export function keepBest(game: string, score: number, name: string): boolean {
    const all = bests(), b = all[game];
    if (score <= 0 || (b && b.score >= score)) return false;
    all[game] = { score, name: name.slice(0, 12), at: Date.now() };
    saveJson(KEY, all);
    arcadeUi.best++;
    return true;
}
