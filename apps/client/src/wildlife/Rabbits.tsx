// Rabbits on the town's lawns: groups from rabbits.ts, drawn and animated by Animals.tsx. They
// nibble the grass with the head down, sit up and watch you within 12 m and dash off within 4 m;
// every move is a hop (the bounding gait), small ones keep close.
import { animalLayer } from './Animals.tsx';
import { makeRabbits } from './rabbits.ts';
import { KIT_TINT, RABBIT_RIG, rabbitBody, rabbitHead, rabbitLeg, rabbitMaterial } from './rabbitModel.ts';

export const Rabbits = animalLayer({
    name: 'rabbit',
    herds: makeRabbits,
    rig: RABBIT_RIG,
    parts: () => ({ body: rabbitBody(), head: rabbitHead(), leg: rabbitLeg() }),
    material: rabbitMaterial,
    size: 1.25,
    body: { r: 0.08, h: 0.25, along: 0.06 },
    view: 130,
    far: 0.055,
    alert: 12,
    flee: 4,
    fleeSpeed: 7,
    fleeTime: [0.9, 0.6],
    returnSpeed: 0.8,
    stride: { walk: 0.35, run: 0.55, runAbove: 0.25 },   // always hops when it moves
    bound: true,
    legSwing: { walk: 0.5, run: 0.9 },
    head: { watch: 0.35, down: -0.55, sway: 0.05, dip: 0.02 },
    youngTint: KIT_TINT,
});
