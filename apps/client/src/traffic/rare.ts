// The rare cars: one car in forty-five that drives is one of four made up for the town, with names of
// their own and no make's shape (issue #676). Which car it is follows from the car's number, so everybody
// sees the same one; the simulation knows nothing of it, a rare one is as long as any of its kind.
// A model is made the first time one of it comes near, never before.
// After them the town's own three (townCars.ts), one of each, told by their ids.
import { Color, type MeshStandardMaterial } from 'three';
import { MODELS, TOWN_FIRST, carLength, isTownCar, mix } from '@elmhood/traffic';
import { HEAD, LEFT_LAMP, PAINT, RIGHT_LAMP, TAIL, VehicleBuilder, surface } from '../vehicles/builder.ts';
import { type CarSpec } from '../vehicles/carBody.ts';
import { band, roundLamps } from '../vehicles/trim.ts';
import { Fleet } from '../vehicles/fleet.ts';
import type { Words } from '../sightings.ts';
import { pictured, vehicleMaterial } from '../vehicles/material.ts';
import { whole } from '../world/slots.ts';
import { axles, carModels, modelOf, modelParts, type CarModel } from './models.ts';
import { townPicture } from './livery.ts';
import { TOWN } from './townCars.ts';

/** One driving car in so many is rare. */
export const ONE_IN = 45;
/** So near one is seen (m), when it is in the picture; and what is said the first time (sightings.ts). */
export const SEEN_AT = 45;
export const CAR_WORDS: Words = { there: 'Där kör', one: 'Sällsynt bil', all: 'sällsynta bilar' };

/** Dev: `?rare=all`, every car is one. */
const ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rare') === 'all';

export type RareCar = {
    id: string; name: string;
    /** the simulation's kind of car it is, as long as those */
    kind: number;
    /** its engine: a big V8, a whining electric one, a puttering little one (ambience/) */
    sound: 'v8' | 'whine' | 'putter';
    paint: Color;
    /** what there is to see of its breath on a cold day */
    exhaust: boolean;
    spec: CarSpec;
    /** it has something of the town's own picture on it (livery.ts): its paint, by where in it a point of the body is (vehicles/builder.ts), and its plates */
    livery?: VehicleBuilder['livery'];
    /** what no other car has; `z(d)`: d metres back from the nose */
    more(b: VehicleBuilder, s: CarSpec, z: (d: number) => number): void;
};

const CHROME = surface('#d3d8db', 0.14, 0.95), WHITE = surface('#f4f1e6', 0.3, 0.1), BLACK = surface('#141517', 0.3), CARBON = surface('#1b1d20', 0.45, 0.2);
const PAINTED = surface('#ffffff', 0.3, 0.2, PAINT), AMBER = (side: 1 | -1) => surface('#d07a26', 0.2, 0, side < 0 ? LEFT_LAMP : RIGHT_LAMP);
const LIGHT = surface('#dff3ff', 0.1, 0.1, HEAD), RED = surface('#a01512', 0.12, 0, TAIL);
const both = (f: (x: 1 | -1) => void) => { f(1); f(-1); };
/** A box on both sides of the car, from `x0` to `x1` out from its middle. */
const pair = (b: VehicleBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Parameters<VehicleBuilder['box']>[6]) =>
    both((sx) => b.box(Math.min(sx * x0, sx * x1), Math.max(sx * x0, sx * x1), y0, y1, z0, z1, s, true));

const [PEA, FLASH, RUMBLE, DREAM] = [carLength(0), carLength(16), carLength(32), carLength(48)] as const;

/** One for each of the simulation's four lengths, then the town's own. */
export const RARE: readonly RareCar[] = [
    {
        id: 'artan', name: 'Ärtan', kind: 0, sound: 'putter', paint: new Color('#8fc04a'), exhaust: true,
        spec: { // round as a pea, a cream-coloured roof
            len: PEA, width: 1.62, sill: 0.24, axles: axles(PEA), wheel: { r: 0.31, w: 0.17, rim: 0.2, spokes: 9 },
            deck: [[0, 0.62], [0.08, 0.78], [0.35, 0.93], [0.8, 1.0], [2.9, 1.04], [3.4, 0.98], [3.75, 0.82], [3.9, 0.66]],
            cabin: { foot: 0.95, front: [1.35, 1.5], top: [1.95, 1.62], rear: [2.6, 1.52], end: 3.3, inset: 0.2 },
            panes: [[1.2, 2.0], [2.1, 2.75]], doors: [1.1, 2.05], handles: [1.8], roof: '#f4efdc', face: { lamp: [0.47, 0.66] },
        },
        more(b, s, z) {
            // bright bumpers, and round lamps that look out of the wings
            band(b, s, false, { y: [0.36, 0.43], out: 0.05, to: 0.22 }, CHROME);
            band(b, s, true, { y: [0.36, 0.43], out: 0.05, to: 0.22 }, CHROME);
            roundLamps(b, false, { x: 0.47, y: 0.66, z: z(-0.02), r: 0.125, deep: 0.42 }, LIGHT, CHROME, PAINTED);
            roundLamps(b, false, { x: 0.5, y: 0.485, z: z(-0.004), r: 0.04, deep: 0.12 }, AMBER, CHROME, PAINTED, 8);
            roundLamps(b, true, { x: 0.55, y: 0.6, z: z(PEA + 0.015), r: 0.065, deep: 0.16 }, RED, CHROME, PAINTED, 10);
            roundLamps(b, true, { x: 0.55, y: 0.485, z: z(PEA + 0.008), r: 0.035, deep: 0.12 }, AMBER, CHROME, PAINTED, 8);
            // a smile of a grille
            for (const [y, w] of [[0.55, 0.26], [0.52, 0.22], [0.49, 0.17]] as const) band(b, s, false, { y: [y, y + 0.012], out: 0.008, x: [0, w] }, BLACK);
            // a little rack on the roof with a suitcase on it
            pair(b, 0.36, 0.39, s.cabin.top[1] - 0.02, s.cabin.top[1] + 0.09, z(1.6), z(2.5), CHROME);
            for (const d of [1.62, 2.05, 2.47]) b.box(-0.39, 0.39, s.cabin.top[1] + 0.06, s.cabin.top[1] + 0.09, z(d), z(d) + 0.03, CHROME);
            b.box(-0.3, 0.3, s.cabin.top[1] + 0.09, s.cabin.top[1] + 0.29, z(1.75), z(2.3), surface('#9a5b32', 0.7), true);
            for (const d of [1.85, 2.17]) b.box(-0.305, 0.305, s.cabin.top[1] + 0.085, s.cabin.top[1] + 0.295, z(d), z(d) + 0.04, surface('#5e3720', 0.7));
        },
    },
    {
        id: 'blixten', name: 'Blixten', kind: 16, sound: 'whine', paint: new Color('#2f7fd6'), exhaust: false,
        spec: { // low and wide, electric: a line of light from side to side at both ends, a wing
            len: FLASH, width: 1.96, sill: 0.13, axles: axles(FLASH), wheel: { r: 0.35, w: 0.27, rim: 0.28, spokes: 5 }, darkRoof: true,
            deck: [[0, 0.42], [0.08, 0.52], [0.5, 0.66], [1.05, 0.78], [2.2, 0.78], [3.5, 0.86], [4.3, 0.88], [4.6, 0.82]],
            cabin: { foot: 1.2, front: [2.1, 1.12], top: [2.6, 1.17], rear: [3.1, 1.13], end: 4.2, inset: 0.32 },
            panes: [[1.75, 2.95]], doors: [1.55, 2.9], handles: [2.6], face: { tail: 'dark', lamp: [0.55, 0.36] },
        },
        more(b, s, z) {
            band(b, s, false, { y: [0.345, 0.375], out: 0.012, to: 0.32 }, LIGHT);
            band(b, s, false, { y: [0.3, 0.325], out: 0.01, x: [0.5, 0.76] }, AMBER);
            band(b, s, true, { y: [0.6, 0.632], out: 0.012, to: 0.34 }, RED);
            band(b, s, true, { y: [0.55, 0.572], out: 0.01, x: [0.55, 0.8] }, AMBER);
            // the lip under the nose, the sills, the fins under the tail
            band(b, s, false, { y: [0.1, 0.135], out: 0.05, to: 0.4 }, CARBON);
            pair(b, 0.95, 1.0, 0.1, 0.2, z(1.6), z(3.0), CARBON);
            for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(x - 0.012, x + 0.012, 0.12, 0.3, z(FLASH - 0.25), z(FLASH + 0.04), CARBON);
            // the wing
            pair(b, 0.6, 0.63, 0.84, 1.08, z(4.2), z(4.36), CARBON);
            b.box(-0.86, 0.86, 1.08, 1.115, z(4.12), z(4.48), CARBON, true);
            pair(b, 0.86, 0.885, 1.02, 1.15, z(4.1), z(4.5), CARBON);
        },
    },
    {
        id: 'mullret', name: 'Mullret', kind: 32, sound: 'v8', paint: new Color('#f0a81c'), exhaust: true,
        spec: { // long bonnet, short tail, wide wheels: two black stripes and an engine that sticks up
            len: RUMBLE, width: 1.93, sill: 0.17, axles: axles(RUMBLE), wheel: { r: 0.36, w: 0.29, rim: 0.23, spokes: 5 },
            deck: [[0, 0.66], [0.07, 0.8], [0.4, 0.87], [1.7, 0.95], [3.4, 0.98], [4.1, 1.03], [4.6, 1.04], [4.7, 0.96]],
            cabin: { foot: 1.75, front: [2.4, 1.29], top: [2.85, 1.34], rear: [3.3, 1.3], end: 4.25, inset: 0.26 },
            panes: [[2.15, 3.15]], doors: [1.95, 3.1], handles: [2.85], face: { nose: 'dark', tail: 'dark', lamp: [0.52, 0.475] },
        },
        more(b, s, z) {
            // the stripes, over the bonnet, the roof and the tail
            const strip = (l: [number, number][]) => both((sx) => {
                for (let i = 0; i + 1 < l.length; i++) {
                    const [d0, y0] = l[i]!, [d1, y1] = l[i + 1]!, x0 = sx * 0.1, x1 = sx * 0.34;
                    b.quad([x0, y0, z(d0)], [x1, y0 - 0.008, z(d0)], [x1, y1 - 0.008, z(d1)], [x0, y1, z(d1)], BLACK, [0, 1, 0]);
                }
            });
            strip([[0.1, 0.872], [0.4, 0.934], [1.7, 1.014]]);
            strip([[2.36, 1.348], [2.6, 1.372], [2.85, 1.377], [3.3, 1.366]]);
            strip([[4.28, 1.098], [4.55, 1.104]]);
            // the scoop on the bonnet, its mouth dark, and the pipes along the sills
            b.box(-0.24, 0.24, 0.9, 1.1, z(0.85), z(1.45), CHROME);
            b.box(-0.2, 0.2, 0.96, 1.075, z(0.835), z(0.86), BLACK);
            pair(b, 0.93, 1.0, 0.16, 0.25, z(1.6), z(3.05), CHROME);
            pair(b, 0.42, 0.5, 0.2, 0.27, z(RUMBLE - 0.3), z(RUMBLE + 0.05), CHROME);
            // four round lamps in a dark mouth; three red bars on either side behind; a lip on the tail
            for (const x of [0.4, 0.62]) roundLamps(b, false, { x, y: 0.475, z: z(x > 0.5 ? 0.02 : -0.01), r: 0.092, deep: 0.1 }, LIGHT, CHROME, BLACK);
            for (const y of [0.43, 0.475, 0.52]) band(b, s, false, { y: [y, y + 0.01], out: 0.006, x: [0, 0.29] }, CHROME);
            band(b, s, false, { y: [0.285, 0.325], out: 0.012, x: [0.42, 0.62] }, AMBER);
            for (const x of [0.36, 0.5, 0.64]) band(b, s, true, { y: [0.68, 0.84], out: 0.012, x: [x, x + 0.1] }, x > 0.6 ? AMBER : RED);
            band(b, s, true, { y: [0.985, 1.04], out: 0.05, to: 0.3 }, BLACK);
        },
    },
    {
        id: 'dromaket', name: 'Drömåket', kind: 48, sound: 'v8', paint: new Color('#55b8b4'), exhaust: true,
        spec: { // a long cruiser with fins and a white roof, chrome wherever there is room for it
            len: DREAM, width: 1.98, sill: 0.2, axles: axles(DREAM), wheel: { r: 0.35, w: 0.21, rim: 0.23, spokes: 9 }, roof: '#f6f3e8',
            deck: [[0, 0.72], [0.07, 0.85], [0.4, 0.92], [1.6, 0.97], [4.0, 0.98], [5.1, 0.95], [5.3, 0.86]],
            cabin: { foot: 1.6, front: [2.2, 1.37], top: [2.7, 1.44], rear: [3.35, 1.38], end: 3.95, inset: 0.22 },
            panes: [[1.95, 2.65], [2.73, 3.4]], doors: [1.75, 2.69, 3.45], handles: [2.45, 3.2], face: { nose: 'dark', lamp: [0.56, 0.575], plate: 0.47 },
        },
        more(b, s, z) {
            const body = surface('#ffffff', 0.3, 0.2, 1);
            // the fins, rising to the tail, with a red lamp at the end of each
            both((sx) => {
                const x0 = sx * 0.78, x1 = sx * 0.93, foot = z(3.5), end = z(DREAM + 0.02), top = 1.24;
                b.tri([x1, 0.9, foot], [x1, 0.88, end], [x1 * 0.985, top, end], body, [sx, 0, 0]);
                b.tri([x0, 0.95, foot], [x0, 0.92, end], [x1 * 0.955, top, end], body, [-sx, 0.2, 0]);
                b.quad([x0, 0.95, foot], [x1, 0.9, foot], [x1 * 0.985, top, end], [x1 * 0.955, top, end], body, [0, 1, 0]);
                b.quad([x0, 0.9, end], [x1, 0.88, end], [x1 * 0.985, top, end], [x1 * 0.955, top, end], RED, [0, 0, 1]);
                // a white flash along the side, with a bright edge
                const side = (d0: number, d1: number, y0: number, y1: number, c: typeof WHITE, off: number) =>
                    b.quad([sx * (0.99 + off), y0, z(d0)], [sx * (0.99 + off), y0, z(d1)], [sx * (0.985 + off), y1, z(d1)], [sx * (0.99 + off), y0 + 0.03, z(d0)], c, [sx, 0, 0]);
                side(2.2, 4.75, 0.705, 0.86, WHITE, 0.012);
                b.box(Math.min(sx * 0.985, sx * 1.01), Math.max(sx * 0.985, sx * 1.01), 0.68, 0.705, z(0.6), z(4.85), CHROME);
            });
            // bumpers, a wide grille, a figure on the bonnet
            for (const tail of [false, true]) band(b, s, tail, { y: [0.35, 0.46], out: 0.09, to: 0.42 }, CHROME);
            for (const y of [0.5, 0.545, 0.59, 0.635]) band(b, s, false, { y: [y, y + 0.016], out: 0.02, x: [0, 0.36] }, CHROME);
            for (const x of [0.47, 0.655]) roundLamps(b, false, { x, y: 0.575, z: z(x > 0.5 ? 0.02 : -0.02), r: 0.082, deep: 0.12 }, LIGHT, CHROME, CHROME);
            band(b, s, false, { y: [0.672, 0.7], out: 0.03, to: 0.3 }, CHROME);
            band(b, s, false, { y: [0.385, 0.425], out: 0.1, x: [0.5, 0.66] }, AMBER);
            for (const x of [0.5, 0.68]) roundLamps(b, true, { x, y: 0.62, z: z(DREAM + (x > 0.6 ? 0.0 : 0.02)), r: 0.062, deep: 0.12 }, x > 0.6 ? AMBER : RED, CHROME, CHROME, 10);
            b.box(-0.012, 0.012, 0.93, 1.02, z(0.3), z(0.52), CHROME);
        },
    },
    ...TOWN,
];
const OWN = RARE.length - TOWN.length;

/** Which rare car `id` of this `kind` is, or -1: nearly all are not. */
export const rareOf = (kind: number, id: number): number => (isTownCar(id) ? OWN + id - TOWN_FIRST : ALL || mix(id % 999983, 7919) % ONE_IN === 0 ? (kind >> 4) % MODELS : -1);

const made: (CarModel | undefined)[] = [], making: (Generator<void, CarModel> | undefined)[] = [];
const partsOf = (i: number) => modelParts(RARE[i]!.spec, (b, z) => RARE[i]!.more(b, RARE[i]!.spec, z), RARE[i]!.livery);
export const rareModel = (i: number): CarModel => made[i] ??= whole(partsOf(i));
/** Is model `i` made? Else one part more of it is, for who asks in every picture: the first of a kind comes in sight far off, and took 40 ms at once. */
export function rareReady(i: number): boolean {
    if (made[i]) return true;
    const s = (making[i] ??= partsOf(i)).next();
    if (s.done) { made[i] = s.value; making[i] = undefined; }
    return !!s.done;
}
/** The model a driving car is drawn with and bumped into. */
export function drivenModel(kind: number, id: number): CarModel {
    const r = rareOf(kind, id);
    return r < 0 ? carModels()[modelOf(kind, id)]! : rareModel(r);
}

let own: MeshStandardMaterial | null = null;
/** The rare ones drawn: a fleet each, once there is one. */
export class RareFleets {
    readonly list: (Fleet | undefined)[] = [];
    constructor(private add: (f: Fleet) => void) {}
    of(i: number): Fleet {
        let f = this.list[i];
        if (!f) { f = this.list[i] = new Fleet(`rare: ${RARE[i]!.id}`, [rareModel(i).geo], RARE[i]!.livery ? own ??= pictured(townPicture()) : vehicleMaterial, ALL ? { near: 40, mid: 40, far: 100 } : { near: 4, mid: 4, far: 12 }); this.add(f); }
        return f;
    }
    flush() { for (const f of this.list) f?.flush(); }
    dispose() { for (const f of this.list) { f?.root.removeFromParent(); f?.dispose(); } this.list.length = 0; }
}
