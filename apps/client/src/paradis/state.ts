// The lift as the player has it: the ride under way (player/Player.tsx runs it each tick), what X
// offers at the foot, and the towers once the ground under them is there (Linbana.tsx makes them).
import { signal } from 'sigx';
import { LIFTS, towers, type LiftRide, type Tower } from './lift.ts';
import { heightAt } from '../world/terrain.ts';

/** What hangs on the chair with the rider: nothing, a bicycle, a board, or (in the snow) a pulka. */
export type Hung = 'foot' | 'bike' | 'board' | 'pulka';

export const linbana = {
    /** the ride under way */
    ride: null as (LiftRide & { hung: Hung }) | null,
    /** "Åk linbanan upp" may show (the HUD's copy: `linbanaUi`) */
    prompt: false,
    /** X (or the button) pressed, kept until a tick takes it */
    pressed: false,
};
/** What the HUD shows (paradis/LinbanaHud.tsx): the prompt at the foot, and whether one rides. */
export const linbanaUi = signal({ prompt: false, riding: false });

const made = new Map<number, Tower[]>();
/** A lift's towers, once its ground is there. */
export function towersOf(i: number): Tower[] | null {
    const have = made.get(i);
    if (have) return have;
    const ts = towers(LIFTS[i]!, heightAt);
    if (ts) made.set(i, ts);
    return ts;
}
