// What the player's trampoline offers and says on the screen (TrampolineHud.tsx), and what they ask of it
// (player/Player.tsx). The bouncing is jumper.ts'.
import { signal } from 'sigx';

/** X does: up onto the trampoline here, or down from it. */
export type TrampPrompt = '' | 'on' | 'off';

export const trampUi = signal({ prompt: '' as TrampPrompt, on: false, /** the line under the banner: big and small */ line: '', small: '' });
/** X, or a tap on the prompt: taken by the next tick. */
export const trampPress = { pressed: false };
