// What grazes in the pastures between the towns (grazers.ts), a kind a layer, drawn by Animals.tsx. They are used to people: they look up, and never run.
import { burst, synth } from '../ambience/synth.ts';
import { environment } from '../sky/environment.ts';
import { animalLayer, type Species } from './Animals.tsx';
import { COW_RIG, cowBody, cowHead, cowLeg, grazerMaterial } from './cowModel.ts';
import { COW, GRAZERS, HORSE, SHEEP } from './grazerKinds.ts';
import { grazersIn, kindIn, type Grazer } from './grazers.ts';
import { HORSE_RIG, horseBody, horseHead, horseLeg } from './horseModel.ts';
import { SHEEP_RIG, sheepBody, sheepHead, sheepLeg } from './sheepModel.ts';

const voice = synth({ tone: 0.14, hiss: 0.2 });
/** At most one call so often, whichever kind (ms), and heard from so far (m). */
const CALLS = 45_000, HEARD = 40;
let last = -Infinity;
/** Now and then, when one looks up at whoever comes: `call` with how loud. */
const calls = (call: (g: number) => void) => (_x: number, _y: number, _z: number, dist: number) => {
    const now = performance.now();
    if (now - last < CALLS || dist > HEARD || Math.random() < 0.5) return;
    last = now;
    call(0.16 * (1 - dist / HEARD));
};
function moo(g: number) {
    const f = 128 + 26 * Math.random();
    voice.tone(f, 1.7, g, 'triangle', 0, 0.8);
    voice.tone(f * 2, 1.4, g * 0.35, 'sine', 0.12, 0.8);
    burst(380, 1.4, 1.2, g * 0.3, 0.2);
}
/** A breath out through the nose, twice. */
function snort(g: number) { burst(700, 0.35, 0.9, g * 1.1, 0); burst(560, 0.5, 0.9, g * 0.8, 0.32); }
function bleat(g: number) {
    const f = 330 + 70 * Math.random();
    for (let i = 0; i < 7; i++) voice.tone(f * (1 - 0.012 * i), 0.13, g * 0.5 * (1 - i * 0.09), 'triangle', i * 0.09, 0.96);
}

const layer = (g: Grazer, s: Pick<Species, 'rig' | 'parts' | 'size' | 'body' | 'far' | 'stride' | 'head' | 'onAlert'>) => animalLayer({
    name: g.name, herds: () => [], pastured: (p) => (kindIn(p, GRAZERS) === g ? grazersIn(p, g, environment.date) : []),
    material: grazerMaterial, view: 320, alert: 12, flee: 0, fleeSpeed: 0, fleeTime: [0, 0], returnSpeed: 1, bound: false, ...s,
});

export const Cows = layer(COW, {
    rig: COW_RIG, parts: () => ({ body: cowBody(), head: cowHead(), leg: cowLeg() }), size: 1.05, body: { r: 0.42, h: 1.4, along: 0.42 }, far: 0.32,
    stride: { walk: 1.5, run: 3, runAbove: 3 }, head: { watch: 0.12, down: -1.2, sway: 0.1, dip: 0.04, reach: 0.2 }, onAlert: calls(moo),
});
export const Horses = layer(HORSE, {
    rig: HORSE_RIG, parts: () => ({ body: horseBody(), head: horseHead(), leg: horseLeg() }), size: 1.08, body: { r: 0.36, h: 1.5, along: 0.36 }, far: 0.3,
    stride: { walk: 1.6, run: 3, runAbove: 3 }, head: { watch: 0.1, down: -1.5, sway: 0.08, dip: 0.05, reach: 0.16 }, onAlert: calls(snort),
});
export const Sheep = layer(SHEEP, {
    rig: SHEEP_RIG, parts: () => ({ body: sheepBody(), head: sheepHead(), leg: sheepLeg() }), size: 1.05, body: { r: 0.24, h: 0.85, along: 0.2 }, far: 0.17,
    stride: { walk: 0.8, run: 1.6, runAbove: 3 }, head: { watch: 0.1, down: -1.2, sway: 0.12, dip: 0.04, reach: 0.18 }, onAlert: calls(bleat),
});
