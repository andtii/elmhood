// The cows in the pastures between the towns (grazers.ts), drawn by Animals.tsx. They are used to people: they look up, and never run.
import { burst, synth } from '../ambience/synth.ts';
import { environment } from '../sky/environment.ts';
import { animalLayer } from './Animals.tsx';
import { COW_RIG, cowBody, cowHead, cowLeg, cowMaterial } from './cowModel.ts';
import { COW } from './cows.ts';
import { grazersIn } from './grazers.ts';

const voice = synth({ tone: 0.14, hiss: 0.2 });
/** At most one so often (ms), and heard from so far (m). */
const CALLS = 45_000, HEARD = 40;
let last = -Infinity;
/** A soft moo now and then, when one looks up at whoever comes. */
function moo(dist: number) {
    const now = performance.now();
    if (now - last < CALLS || dist > HEARD || Math.random() < 0.5) return;
    last = now;
    const g = 0.16 * (1 - dist / HEARD), f = 128 + 26 * Math.random();
    voice.tone(f, 1.7, g, 'triangle', 0, 0.8);
    voice.tone(f * 2, 1.4, g * 0.35, 'sine', 0.12, 0.8);
    burst(380, 1.4, 1.2, g * 0.3, 0.2);
}

export const Cows = animalLayer({
    name: 'cow',
    herds: () => [],
    pastured: (p) => grazersIn(p, COW, environment.date),
    rig: COW_RIG,
    parts: () => ({ body: cowBody(), head: cowHead(), leg: cowLeg() }),
    material: cowMaterial,
    size: 1.05,
    body: { r: 0.42, h: 1.4, along: 0.42 },
    view: 320,
    far: 0.32,
    alert: 12,
    flee: 0,
    fleeSpeed: 0,
    fleeTime: [0, 0],
    returnSpeed: 1,
    stride: { walk: 1.5, run: 3, runAbove: 3 },
    bound: false,
    head: { watch: 0.12, down: -1.2, sway: 0.1, dip: 0.04, reach: 0.2 },
    onAlert: (_x, _y, _z, dist) => moo(dist),
});
