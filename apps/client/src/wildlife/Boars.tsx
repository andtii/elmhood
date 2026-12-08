// Wild boar on the town's green areas: sounders from boars.ts, drawn and animated by Animals.tsx.
// They root in the turf with the snout working side to side, watch you within 20 m and trot off
// within 7 m; the piglets keep close to the sow.
import { animalLayer } from './Animals.tsx';
import { makeSounders } from './boars.ts';
import { BOAR_RIG, PIGLET_TINT, boarBody, boarHead, boarLeg, boarMaterial } from './boarModel.ts';

export const Boars = animalLayer({
    name: 'boar',
    herds: makeSounders,
    rig: BOAR_RIG,
    parts: () => ({ body: boarBody(), head: boarHead(), leg: boarLeg() }),
    material: boarMaterial,
    size: 1.05,
    alert: 20,
    flee: 7,
    fleeSpeed: 6,
    fleeTime: [2.5, 1.5],
    returnSpeed: 1,
    stride: { walk: 0.8, run: 1.5, runAbove: 2.2 },
    bound: false,
    legSwing: { walk: 0.35, run: 0.6 },
    head: { watch: 0.2, down: -0.7, sway: 0.25, dip: 0.06 },
    youngTint: PIGLET_TINT,
});
