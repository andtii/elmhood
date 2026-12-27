// The gym's sounds, made on the spot (ambience/synth.ts): the beat to pull on, a right one brighter the longer the
// row, a miss, a hand slipping, the ground, the jump, the whistle and the stars.
import { synth } from '../ambience/synth.ts';
import type { Say } from './game.ts';

const { tone, hiss } = synth({ tone: 0.008, hiss: 0.012 });
/** Up a pentatonic scale with the row. */
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319];

const PLAY: Record<Say['k'], (s: Say, streak: number) => void> = {
    count: () => tone(440, 0.12, 0.03, 'triangle'),
    go: () => { tone(880, 0.3, 0.035, 'triangle'); hiss(0.18, 0.012, 3200, 3); },
    beat: () => { tone(190, 0.07, 0.03, 'sine', 0, 0.6); hiss(0.04, 0.01, 2400, 2); },
    perfect: (_, n) => { const f = NOTES[Math.min(NOTES.length - 1, n)]!; tone(f, 0.2, 0.03, 'triangle'); tone(f * 1.5, 0.3, 0.018, 'sine', 0.06); },
    good: (_, n) => tone(NOTES[Math.min(NOTES.length - 1, n)]!, 0.16, 0.024, 'triangle'),
    small: () => tone(330, 0.12, 0.02, 'triangle', 0, 0.9),
    miss: () => tone(196, 0.2, 0.026, 'triangle', 0, 0.72),
    slip: () => { hiss(0.22, 0.02, 1500, 2, 0, 0.08); tone(620, 0.16, 0.014, 'sine', 0, 0.7); },
    fall: () => { tone(105, 0.24, 0.05, 'sine', 0.05, 0.55); hiss(0.16, 0.025, 500, 1, 0.05); tone(392, 0.3, 0.02, 'triangle', 0, 0.5); },
    up: () => tone(294, 0.18, 0.02, 'triangle', 0, 1.5),
    hold: () => tone(150, 0.12, 0.022, 'sine', 0, 0.8),
    done: (s) => { for (let i = 0; i <= (s.n ?? 0); i++) tone([523, 659, 784, 1047][i]!, 0.32, 0.03, 'triangle', i * 0.13); },
    over: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.7 : 0.26, 0.032, 'triangle', i * 0.11)); hiss(0.9, 0.01, 5200, 1, 0.3, 0.3); },
};
export const gymSound = (s: Say, streak: number) => PLAY[s.k](s, streak);
export const leapSound = (size: number) => { hiss(0.3 - size * 0.06, 0.024, 700 + 200 * (2 - size), 1.2, 0, 0.09); tone(150, 0.2, 0.025, 'triangle', 0, 2 - size * 0.3); };
export const hopSound = () => hiss(0.2, 0.014, 600, 1.2, 0, 0.08);
