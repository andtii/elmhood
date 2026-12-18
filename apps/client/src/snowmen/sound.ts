// The snowballs' sounds, soft: a little whoosh when one is thrown, a muffled puff when it lands, a
// round soft "pof" when it hits the player. Synthesized noise on the soundscape's bus (ambience/synth.ts),
// so the menu's "Omgivning" volume and the ducking hold.
import { burst } from '../ambience/synth.ts';

/** Quieter the farther (m), silent at 30. */
const far = (d: number) => Math.max(0, 1 - d / 30);

export function throwSound(d: number) {
    const g = 0.012 * far(d);
    if (g > 0.001) burst(1700, 1.1, 0.28, g, 0.55);
}

export function landSound(d: number) {
    const g = 0.03 * far(d);
    if (g > 0.001) burst(650, 0.7, 0.3, g, 0.05);
}

export function hitSound() {
    burst(520, 0.6, 0.42, 0.05, 0.04);
    burst(2300, 0.9, 0.3, 0.014, 0.08);
}
