// What the town knows of the flying game (the game itself is game.ts, loaded only when one goes in): whether it is
// open, the portal's prompt, the press that opens it, and the probe's view of a flight.
import { signal } from 'sigx';

export const flyg = signal({
    /** the game is open: the town isn't drawn, the player stands still before the portal */
    open: false,
    /** in front of the portal: "Gå in i portalen" */
    prompt: false,
});
/** X, a tap on the prompt, or walking into the portal. */
export const flygPress = { pressed: false };
/** The open game, for checks (`__elmhood.flyg()`). */
export const flygProbe: { state: () => unknown } = { state: () => null };
