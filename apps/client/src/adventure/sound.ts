// Liatorp Adventures' little sounds, on the town's sound bus (ambience/synth.ts): a pling for
// something picked up or done, a chord for a quest handed in, a run up for a new level.
import { synth } from '../ambience/synth.ts';

const { tone } = synth({ tone: 0.006, hiss: 0.01 });

export const pickSound = () => { tone(880, 0.12, 0.05, 'triangle'); tone(1320, 0.16, 0.04, 'triangle', 0.07); };
export const doneSound = () => { for (const [i, f] of [523, 659, 784].entries()) tone(f, 0.35, 0.04, 'triangle', i * 0.04); };
export const levelSound = () => { for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) tone(f, 0.28, 0.045, 'triangle', i * 0.09); };
export const coinSound = () => { tone(1568, 0.08, 0.035, 'square'); tone(2093, 0.14, 0.03, 'square', 0.06); };
/** Something went wrong (a snag): two notes going down, gently. */
export const snagSound = () => { tone(587, 0.18, 0.04, 'triangle'); tone(440, 0.3, 0.04, 'triangle', 0.16, 0.92); };
/** A hit in the timing game, and a miss. */
export const hitSound = (n: number) => tone(660 + n * 160, 0.12, 0.045, 'square');
export const missSound = () => tone(220, 0.16, 0.03, 'sawtooth', 0, 0.8);
/** The whoosh of going in or out of the adventure. */
export const whooshSound = (up: boolean) => { for (let i = 0; i < 5; i++) tone(up ? 330 + i * 110 : 770 - i * 110, 0.14, 0.03, 'triangle', i * 0.05); };
