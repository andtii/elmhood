// The lift as the player has it: the ride under way (player/Player.tsx runs it each tick), what X
// offers at either end, and the towers once the ground under them is there (Linbana.tsx makes them).
import { signal } from 'sigx';
import { LIFTS, towers, type LiftRide, type Tower } from './lift.ts';
import { heightAt } from '../world/terrain.ts';

/** What hangs on the chair with the rider: nothing, a bicycle, a board, or (in the snow) a pulka. */
export type Hung = 'foot' | 'bike' | 'board' | 'pulka';

/** Which way X takes one from here: up from the foot, down from the top, '' away from both. */
export type LiftPrompt = '' | 'up' | 'down';

export const linbana = {
    /** the ride under way */
    ride: null as (LiftRide & { hung: Hung }) | null,
    /** "Åk linbanan upp" or "ner" may show (the HUD's copy: `linbanaUi`) */
    prompt: '' as LiftPrompt,
    /** X (or the button) pressed, kept until a tick takes it */
    pressed: false,
};
/** What the HUD shows (paradis/LinbanaHud.tsx): the prompt at either end, and which way one rides. */
export const linbanaUi = signal<{ prompt: LiftPrompt; riding: LiftPrompt }>({ prompt: '', riding: '' });

const made = new Map<number, Tower[]>();
/** A lift's towers, once its ground is there. */
export function towersOf(i: number): Tower[] | null {
    const have = made.get(i);
    if (have) return have;
    const ts = towers(LIFTS[i]!, heightAt);
    if (ts) made.set(i, ts);
    return ts;
}
