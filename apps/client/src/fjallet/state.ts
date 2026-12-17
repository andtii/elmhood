// What the town knows of Paradisfjället (the game itself is game.ts, loaded only when one goes in):
// whether it is open, the portal's prompt, the press that opens it, and the probe's view of a run.
import { signal } from 'sigx';

export const fjall = signal({
    /** the game is open: the town isn't drawn, the player stands still before the portal */
    open: false,
    /** in front of the portal: "Gå in i portalen" */
    prompt: false,
});
/** X, a tap on the prompt, or walking into the portal. */
export const fjallPress = { pressed: false };
/** The open game's state for `__elmhood.fjall()`, and a way to start a run from a check. */
export const fjallProbe: { state: () => unknown; start: ((gear: 'board' | 'ski') => void) | null; scene: unknown } = { state: () => null, start: null, scene: null };
