// A swing's sounds, made on the spot (ambience/synth.ts): its chains as it turns, the air of a leap, the feet in the sand.
import { synth } from '../ambience/synth.ts';

const { tone, hiss } = synth({ tone: 0.02, hiss: 0.02 });

/** Where it turns, `high` 0..1 out. */
export function creak(high: number) {
    if (high < 0.12) return;
    tone(520 + 140 * high, 0.16, 0.004 + 0.007 * high, 'triangle', 0, 1.25);
    hiss(0.35, 0.004 + 0.008 * high, 700, 1.2, 0.05, 0.15);
}
export const leap = () => hiss(0.45, 0.02, 650, 1.2, 0, 0.18);
export const land = () => { tone(80, 0.15, 0.03, 'sine', 0, 0.6); hiss(0.18, 0.018, 900, 1); };
/** Down a slide. */
export const whoosh = () => hiss(0.9, 0.022, 900, 0.9, 0.1, 0.35);
