// The clatter of wings when a flock takes off in front of somebody.
import { synth } from '../ambience/synth.ts';

const { hiss } = synth({ tone: 0.01, hiss: 0.012 }, true);

/** A flock up at once, `d` m away. */
export function clatter(d: number) {
    const loud = 0.05 / (1 + d / 6);
    for (let i = 0; i < 10; i++) {
        const u = i / 10;
        hiss(0.06, loud * (1 - 0.8 * u) * (0.6 + 0.4 * Math.random()), 700 + 900 * Math.random(), 0.9, u * 0.7 + Math.random() * 0.03);
    }
}
