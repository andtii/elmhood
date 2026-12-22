import { synth } from '../ambience/synth.ts';

const { tone, hiss } = synth({ tone: .004, hiss: .006 });

export const bkSounds = {
    /** the ball leaves the hands */
    throw(g = 1) { hiss(0.12, 0.05 * g, 900, 1.2, 0); },
    /** the ball on the floor at `v` m/s: a hollow thump in a big hall */
    bounce(v: number, g = 1) {
        const k = Math.min(1, v / 6) * g;
        tone(95, 0.16, 0.22 * k, 'sine', 0, 0.55);
        tone(190, 0.08, 0.06 * k, 'triangle', 0, 0.7);
        hiss(0.05, 0.05 * k, 2200, 2, 0);
        tone(95, 0.3, 0.03 * k, 'sine', 0.11, 0.55);       // the hall gives it back
    },
    /** steel: the rim rings */
    rim(v: number, g = 1) {
        const k = Math.min(1, v / 4) * g;
        tone(620, 0.5, 0.09 * k, 'triangle', 0, 0.98);
        tone(1530, 0.35, 0.05 * k, 'sine', 0, 0.99);
        tone(2410, 0.22, 0.03 * k, 'sine', 0, 0.99);
        hiss(0.04, 0.06 * k, 3000, 3, 0);
    },
    /** the board: a dull thud with a rattle */
    board(v: number, g = 1) {
        const k = Math.min(1, v / 5) * g;
        tone(150, 0.14, 0.14 * k, 'square', 0, 0.6);
        hiss(0.12, 0.08 * k, 700, 1.5, 0);
    },
    /** through the net */
    swish(g = 1) { hiss(0.32, 0.16 * g, 5200, 0.9, 0, 0.02); hiss(0.22, 0.06 * g, 9000, 1.4, 0.05, 0.03); },
    /** the crowd: a cheer, bigger for a swish or a three */
    cheer(big: number, g = 1) {
        for (let i = 0; i < 6; i++) hiss(1.1 + 0.4 * big + Math.random() * 0.4, (0.035 + 0.03 * big) * g, 700 + Math.random() * 900, 1.1, i * 0.05, 0.12);
        if (big > 0.5) for (let i = 0; i < 3; i++) tone(1800 + Math.random() * 600, 0.25, 0.02 * g, 'sine', 0.2 + i * 0.12, 1.3);   // whistles
    },
    /** the crowd sighs */
    aww(g = 1) { hiss(0.9, 0.04 * g, 500, 1.4, 0, 0.15); },
    /** the meter crosses into the "perfekt" zone */
    tick() { tone(1320, 0.06, 0.04, 'sine', 0, 1); },
};
