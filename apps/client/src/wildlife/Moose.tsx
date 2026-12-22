// Moose round the towns: groups from moose.ts, drawn and animated by Animals.tsx. Big and calm:
// they look up and watch you from 40 m, and only when you come within 14 m do they trot off a
// stretch before wandering back. A cow or bull that notices you now and then gives a low grunt.
import { animalLayer } from './Animals.tsx';
import { makeMoose } from './moose.ts';
import { parkHerds } from './park.ts';
import { CALF_TINT, MOOSE_RIG, mooseAntlers, mooseBody, mooseHead, mooseLeg, mooseMaterial } from './mooseModel.ts';
import { burst, synth } from '../ambience/synth.ts';

const voice = synth({ tone: 0.18, hiss: 0.2 });
const CALL_EVERY = 25_000;  // ms: at most one grunt this often
const HEARD = 60;           // m
let lastCall = -Infinity;

/** A low, nasal grunt that slides down, with a breath through it; quieter the farther off. */
function grunt(dist: number) {
    const now = performance.now();
    if (now - lastCall < CALL_EVERY || dist > HEARD || Math.random() < 0.4) return;
    lastCall = now;
    const g = 0.22 * (1 - dist / HEARD);
    voice.tone(118, 1.1, g, 'triangle', 0, 0.68);
    voice.tone(236, 0.9, g * 0.25, 'sine', 0.05, 0.7);
    burst(420, 1.5, 1.0, g * 0.5, 0.3);
}

/** Leaves between big teeth, and a pleased, short grunt. */
function munch(dist: number) {
    const g = Math.max(0, 1 - dist / 20);
    for (let i = 0; i < 9; i++) voice.hiss(0.16, 0.05 * g, 1500 + 500 * (i % 3), 1.4, 0.2 + i * 0.52, 0.03);
    voice.tone(132, 0.5, 0.09 * g, 'triangle', 1.4, 0.8);
}

export const Moose = animalLayer({
    name: 'moose',
    herds: (t) => [...makeMoose(t), ...parkHerds(t)],
    rig: MOOSE_RIG,
    parts: () => ({ body: mooseBody(), head: mooseHead(), leg: mooseLeg() }),
    headgear: mooseAntlers,
    material: mooseMaterial,
    size: 1,
    body: { r: 0.42, h: 2.1, along: 0.42 },  // barrel 0.75 m wide, 2 m long, hump at 2 m
    view: 300,
    far: 0.25,
    alert: 40,
    flee: 14,
    fleeSpeed: 5,
    fleeTime: [3, 2],
    returnSpeed: 0.7,
    stride: { walk: 1.7, run: 3, runAbove: 2.4 },
    bound: false,
    legSwing: { walk: 0.32, run: 0.55 },
    head: { watch: 0.25, down: -0.75, sway: 0.08, dip: 0.05 },
    youngTint: CALF_TINT,
    onEat: munch,
    onAlert: (_x, _y, _z, dist) => grunt(dist),
});
