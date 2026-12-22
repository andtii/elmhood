// Boule's sounds, made on the spot (section 62): steel on steel (a bright clack with a ring after
// it), the jack's dry tock, the crunch of a ball landing in the gravel and its roll, the dull thud
// of a board. Through the soundscape's bus, as shuffleboard's (shuffle/sound.ts).
import { synth } from '../ambience/synth.ts';

/** How loud a court's sounds are at `d` metres from the listener. */
export const bouleGain = (d: number) => Math.max(0, 1 - d / 40) ** 2;

const { tone, hiss: grit } = synth({ tone: .001, hiss: .008 });

export const bouleSounds = {
    measure(close: boolean) { tone(980, .07, .034); if (close) tone(1470, .16, .04, 'sine', .095); },
    toss(p: number) { tone(175, .1, .06, 'triangle', 0, .48); grit(0.12, 0.03 + 0.03 * p, 900, 0.6); },
    /** boule on boule, closing at `v` m/s: a clack and the steel ringing on */
    clack(v: number, g = 1) {
        const k = Math.min(1, 0.25 + v / 4) * g;
        tone(2650, 0.05, 0.16 * k, 'square', 0, 0.8);
        tone(3870, 0.35, 0.05 * k, 'sine', 0, 0.999);
        tone(5230, 0.22, 0.03 * k, 'sine', 0, 0.999);
    },
    /** a boule on the jack, or the jack on a boule */
    tock(v: number, g = 1) { const k = Math.min(1, 0.3 + v / 3) * g; tone(1500, 0.05, 0.1 * k, 'triangle', 0, 0.7); tone(2400, 0.08, 0.04 * k); },
    /** landing in the gravel */
    land(v: number, g = 1) { const k = Math.min(1, 0.2 + v / 6) * g; grit(0.22, 0.22 * k, 700, 0.7); grit(0.1, 0.12 * k, 2600, 1.2); tone(120, 0.12, 0.06 * k); },
    /** a board */
    board(v: number, g = 1) { const k = Math.min(1, 0.3 + v / 3) * g; tone(190, 0.16, 0.16 * k, 'triangle', 0, 0.75); grit(0.06, 0.05 * k, 1200); },
    /** rolling in the gravel, now and then while a ball moves (`v` m/s) */
    roll(v: number, g = 1) { grit(0.09, Math.min(0.05, 0.012 + v * 0.01) * g, 1800 + v * 300, 1.5); },
};
