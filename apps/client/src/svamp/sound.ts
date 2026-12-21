// Mushroom picking's little sounds, on the town's sound bus (ambience/synth.ts).
import { synth } from '../ambience/synth.ts';

const { tone } = synth({ tone: 0.006, hiss: 0.01 });

/** A soft pop for a mushroom found; a Karl Johan a little brighter. */
export const pickSound = (big = false) => { tone(big ? 784 : 660, 0.1, 0.045, 'triangle'); tone(big ? 1175 : 990, 0.14, 0.035, 'triangle', 0.06); };
/** Two low notes: this one is left standing. */
export const nopeSound = () => { tone(392, 0.14, 0.035, 'triangle'); tone(330, 0.2, 0.03, 'triangle', 0.12); };
