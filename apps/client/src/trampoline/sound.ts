// A trampoline's sounds, made on the spot (ambience/synth.ts): the mat taking one and throwing one up, its springs,
// the air in a trick, and a little chime for a jump just in time.
import { synth } from '../ambience/synth.ts';
import type { Hit } from './bounce.ts';

const { tone, hiss } = synth({ tone: 0.012, hiss: 0.02 });

/** Into the mat, `hard` 0..1, heard `near` 0..1. */
export function matSound(hard: number, near = 1) {
    const g = (0.02 + 0.035 * hard) * near;
    if (g < 0.003) return;
    tone(105 - 25 * hard, 0.26, g, 'sine', 0, 0.62);
    hiss(0.16, g * 0.5, 1700, 5, 0.02);
}
/** Thrown up: the springs' boing, higher the higher one goes. */
export function upSound(hit: Hit | 'plain', high: number, near = 1) {
    const g = (0.012 + 0.02 * high) * near;
    if (g < 0.003) return;
    tone(150 + 70 * high, 0.24, g, 'triangle', 0, 1.7);
    if (hit === 'perfect') { tone(784, 0.16, 0.014 * near, 'sine', 0.02); tone(1175, 0.26, 0.012 * near, 'sine', 0.09); }
}
export const trickSound = () => hiss(0.42, 0.022, 620, 1.2, 0, 0.18);
export const downSound = () => { tone(82, 0.16, 0.035, 'sine', 0, 0.6); hiss(0.12, 0.012, 420, 1); };
