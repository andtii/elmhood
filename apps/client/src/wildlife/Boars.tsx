// Wild boar on the town's green areas: sounders from boars.ts, drawn and animated by Animals.tsx.
// They root in the turf with the snout working side to side. Town boar are used to people: they
// keep rooting until you are close, look up within 9 m and only trot a few metres off when you
// come within 3 m. The piglets keep close to the sow.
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
    body: { r: 0.25, h: 0.9, along: 0.25 },  // barrel 0.46 m wide, 1.1 m long, crest at 0.9 m
    view: 220,
    far: 0.15,
    alert: 9,
    flee: 3,
    fleeSpeed: 3.5,
    fleeTime: [1.2, 0.8],
    returnSpeed: 1,
    stride: { walk: 0.8, run: 1.5, runAbove: 2.2 },
    bound: false,
    legSwing: { walk: 0.35, run: 0.6 },
    head: { watch: 0.2, down: -0.7, sway: 0.25, dip: 0.06 },
    youngTint: PIGLET_TINT,
});
