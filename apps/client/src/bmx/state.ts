// What the town knows of the factory's game (the game itself is game.ts, loaded only when one goes in): whether it is open,
// the door's prompt, the press that opens it, and the probe's view of a ride.
import { signal } from 'sigx';

export const bmx = signal({ /** the game is open: the town isn't drawn, the player stands still before the door */ open: false, /** at the door: "Cykla inomhus" */ prompt: false });
/** X, a tap on the prompt, or walking into the door. */
export const bmxPress = { pressed: false };
/** The open game, for checks (`__elmhood.bmx()`). */
export const bmxProbe: { state: () => unknown } = { state: () => null };
