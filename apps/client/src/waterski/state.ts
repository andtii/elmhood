// What water skiing offers and says on the screen (WaterskiHud.tsx), what the player asks of it (player/Player.tsx), and the
// boats that are out now, for their drawing and their sound. The skiing itself is skier.ts'.
import { signal } from 'sigx';

/** X does: out with the skis, or back to the jetty. */
export const skiUi = signal({ prompt: '' as '' | 'on' | 'off', line: '', small: '' });
/** X, or a tap on the prompt: taken by the next tick. */
export const skiPress = { pressed: false };
/** The motorboats near, as they are drawn: whose, where, and how fast (m/s). */
export const skiBoats: { key: string; x: number; z: number; v: number }[] = [];
