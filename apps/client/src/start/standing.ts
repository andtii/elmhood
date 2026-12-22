// What the player can do without until they stand in town: it waits for that, so the ground under them comes sooner
// (the cars' roads and models, the buses' timetables, the animals, the sounds: a second of a phone's time, and 600 kB).
import { signal } from 'sigx';
import { reached } from './times.ts';

/** `on`: the player stands on the ground (player/Player.tsx says so), once and for all. */
export const standing = signal({ on: false });

const waiting: (() => void)[] = [];

/** `fn` when the player stands, or at once when they do already. */
export function whenStanding(fn: () => void): void {
    if (standing.on) fn(); else waiting.push(fn);
}

/** The player has ground under them (or, not `ground`, has waited NO_LONGER for it). */
export function stands(ground = true): void {
    if (standing.on) return;
    standing.on = true;
    if (ground) reached('stands');
    for (const fn of waiting.splice(0)) fn();
}

/** No ground after this long (ms; the network went, a tile didn't come): the rest comes all the same. */
export const NO_LONGER = 45000;
