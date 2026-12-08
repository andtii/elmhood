// Roe deer around Älmhult: herds from herds.ts, drawn and animated by Animals.tsx. They look up
// within 25 m and bound away within 9 m.
import { animalLayer } from './Animals.tsx';
import { makeHerds } from './herds.ts';
import { RIG, deerBody, deerHead, deerLeg, deerMaterial } from './model.ts';

export const Deer = animalLayer({
    name: 'deer',
    herds: makeHerds,
    rig: RIG,
    parts: () => ({ body: deerBody(), head: deerHead(), leg: deerLeg() }),
    material: deerMaterial,
    size: 1.15,
    alert: 25,
    flee: 9,
    fleeSpeed: 9,
    fleeTime: [2.5, 1],
    returnSpeed: 1.2,
    stride: { walk: 1.1, run: 2.6, runAbove: 2.5 },
    bound: true,
    legSwing: { walk: 0.38, run: 0.75 },
    head: { watch: 0.15, down: -1.95, sway: 0, dip: 0.04 },
});
