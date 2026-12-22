// The rare cars: one car in forty-five that drives is one of four made up for the town, with names of
// their own and no make's shape (issue #676). Which car it is follows from the car's number, so everybody
// sees the same one; the simulation knows nothing of it, a rare one is as long as any of its kind.
// A model is made the first time one of it comes near, never before.
import { Color } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { MODELS, carLength, mix } from '@elmhood/traffic';
import { HEAD, TAIL, VehicleBuilder, surface } from '../vehicles/builder.ts';
import { type CarSpec } from '../vehicles/carBody.ts';
import { Fleet } from '../vehicles/fleet.ts';
import type { Words } from '../sightings.ts';
import { vehicleMaterial } from '../vehicles/material.ts';
import { axles, carModels, modelFrom, modelOf, type CarModel } from './models.ts';

/** One driving car in so many is rare. */
export const ONE_IN = 45;
/** So near one is seen (m), when it is in the picture; and what is said the first time (sightings.ts). */
export const SEEN_AT = 45;
export const CAR_WORDS: Words = { there: 'Där kör', one: 'Sällsynt bil', all: 'sällsynta bilar' };

/** Dev: `?rare=all`, every car is one. */
const ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rare') === 'all';

export type RareCar = {
    id: string; name: string;
    /** its engine: a big V8, a whining electric one, a puttering little one (ambience/) */
    sound: 'v8' | 'whine' | 'putter';
    paint: Color;
    /** what there is to see of its breath on a cold day */
    exhaust: boolean;
    spec: CarSpec;
    /** what no other car has; `z(d)`: d metres back from the nose */
    more(b: VehicleBuilder, s: CarSpec, z: (d: number) => number): void;
};

const CHROME = surface('#d3d8db', 0.14, 0.95), WHITE = surface('#f4f1e6', 0.3, 0.1), BLACK = surface('#141517', 0.3), CARBON = surface('#1b1d20', 0.45, 0.2);
const LIGHT = surface('#dff3ff', 0.1, 0.1, HEAD), RED = surface('#a01512', 0.12, 0, TAIL);
const both = (f: (x: 1 | -1) => void) => { f(1); f(-1); };
/** A box on both sides of the car, from `x0` to `x1` out from its middle. */
const pair = (b: VehicleBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Parameters<VehicleBuilder['box']>[6]) =>
    both((sx) => b.box(Math.min(sx * x0, sx * x1), Math.max(sx * x0, sx * x1), y0, y1, z0, z1, s, true));

const [PEA, FLASH, RUMBLE, DREAM] = [carLength(0), carLength(16), carLength(32), carLength(48)] as const;

/** One for each of the simulation's four lengths. */
export const RARE: readonly RareCar[] = [
    {
        id: 'artan', name: 'Ärtan', sound: 'putter', paint: new Color('#8fc04a'), exhaust: true,
        spec: { // round as a pea, a cream-coloured roof
            len: PEA, width: 1.62, sill: 0.24, axles: axles(PEA), wheel: { r: 0.31, w: 0.17, rim: 0.2, spokes: 9 },
            deck: [[0, 0.62], [0.08, 0.78], [0.35, 0.93], [0.8, 1.0], [2.9, 1.04], [3.4, 0.98], [3.75, 0.82], [3.9, 0.66]],
            cabin: { foot: 0.95, front: [1.35, 1.5], top: [1.95, 1.62], rear: [2.6, 1.52], end: 3.3, inset: 0.2 },
            panes: [[1.2, 2.0], [2.1, 2.75]], doors: [1.1, 2.05], handles: [1.8], roof: '#f4efdc',
        },
        more(b, s, z) {
            // bumpers of bright tube, a spare wheel's cover on the tail, round lamps on the wings
            for (const d of [-0.05, PEA]) b.box(-0.66, 0.66, 0.36, 0.44, z(d), z(d) + 0.05, CHROME, true);
            both((sx) => {
                const x = sx * 0.55, at = (a: number, r: number, zz: number): V3 => [x + Math.cos(a) * r, 0.83 + Math.sin(a) * r, zz];
                for (let i = 0; i < 10; i++) {
                    const a = (i / 10) * Math.PI * 2, c = ((i + 1) / 10) * Math.PI * 2;
                    b.tri([x, 0.83, z(-0.08)], at(a, 0.12, z(-0.06)), at(c, 0.12, z(-0.06)), LIGHT, [0, 0, -1]);
                    b.quad(at(a, 0.12, z(-0.06)), at(c, 0.12, z(-0.06)), at(c, 0.145, z(0.22)), at(a, 0.145, z(0.22)), CHROME, [Math.cos(a), Math.sin(a), 0]);
                }
            });
            // a little rack on the roof with a suitcase on it
            pair(b, 0.36, 0.39, s.cabin.top[1] - 0.02, s.cabin.top[1] + 0.09, z(1.6), z(2.5), CHROME);
            for (const d of [1.62, 2.05, 2.47]) b.box(-0.39, 0.39, s.cabin.top[1] + 0.06, s.cabin.top[1] + 0.09, z(d), z(d) + 0.03, CHROME);
            b.box(-0.3, 0.3, s.cabin.top[1] + 0.09, s.cabin.top[1] + 0.29, z(1.75), z(2.3), surface('#9a5b32', 0.7), true);
            for (const d of [1.85, 2.17]) b.box(-0.305, 0.305, s.cabin.top[1] + 0.085, s.cabin.top[1] + 0.295, z(d), z(d) + 0.04, surface('#5e3720', 0.7));
        },
    },
    {
        id: 'blixten', name: 'Blixten', sound: 'whine', paint: new Color('#2f7fd6'), exhaust: false,
        spec: { // low and wide, electric: a line of light from side to side at both ends, a wing
            len: FLASH, width: 1.96, sill: 0.13, axles: axles(FLASH), wheel: { r: 0.35, w: 0.27, rim: 0.28, spokes: 5 }, darkRoof: true,
            deck: [[0, 0.42], [0.08, 0.52], [0.5, 0.66], [1.05, 0.78], [2.2, 0.78], [3.5, 0.86], [4.3, 0.88], [4.6, 0.82]],
            cabin: { foot: 1.2, front: [2.1, 1.12], top: [2.6, 1.17], rear: [3.1, 1.13], end: 4.2, inset: 0.32 },
            panes: [[1.75, 2.95]], doors: [1.55, 2.9], handles: [2.6],
        },
        more(b, s, z) {
            b.box(-0.8, 0.8, 0.46, 0.485, z(-0.035), z(0.02), LIGHT, true);
            b.box(-0.82, 0.82, 0.72, 0.75, z(FLASH - 0.02), z(FLASH + 0.03), RED, true);
            // the lip under the nose, the sills, the fins under the tail
            b.box(-0.84, 0.84, 0.1, 0.13, z(-0.06), z(0.3), CARBON, true);
            pair(b, 0.95, 1.0, 0.1, 0.2, z(1.6), z(3.0), CARBON);
            for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(x - 0.012, x + 0.012, 0.12, 0.3, z(FLASH - 0.25), z(FLASH + 0.04), CARBON);
            // the wing
            pair(b, 0.6, 0.63, 0.84, 1.08, z(4.2), z(4.36), CARBON);
            b.box(-0.86, 0.86, 1.08, 1.115, z(4.12), z(4.48), CARBON, true);
            pair(b, 0.86, 0.885, 1.02, 1.15, z(4.1), z(4.5), CARBON);
        },
    },
    {
        id: 'mullret', name: 'Mullret', sound: 'v8', paint: new Color('#f0a81c'), exhaust: true,
        spec: { // long bonnet, short tail, wide wheels: two black stripes and an engine that sticks up
            len: RUMBLE, width: 1.93, sill: 0.17, axles: axles(RUMBLE), wheel: { r: 0.36, w: 0.29, rim: 0.23, spokes: 5 },
            deck: [[0, 0.66], [0.07, 0.8], [0.4, 0.87], [1.7, 0.95], [3.4, 0.98], [4.1, 1.03], [4.6, 1.04], [4.7, 0.96]],
            cabin: { foot: 1.75, front: [2.4, 1.29], top: [2.85, 1.34], rear: [3.3, 1.3], end: 4.25, inset: 0.26 },
            panes: [[2.15, 3.15]], doors: [1.95, 3.1], handles: [2.85],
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
            pair(b, 0.5, 0.6, 0.2, 0.29, z(RUMBLE - 0.1), z(RUMBLE + 0.08), CHROME);
            // a lip on the tail
            b.box(-0.8, 0.8, 1.03, 1.1, z(4.55), z(4.68), BLACK, true);
        },
    },
    {
        id: 'dromaket', name: 'Drömåket', sound: 'v8', paint: new Color('#55b8b4'), exhaust: true,
        spec: { // a long cruiser with fins and a white roof, chrome wherever there is room for it
            len: DREAM, width: 1.98, sill: 0.2, axles: axles(DREAM), wheel: { r: 0.35, w: 0.21, rim: 0.23, spokes: 9 }, roof: '#f6f3e8',
            deck: [[0, 0.72], [0.07, 0.85], [0.4, 0.92], [1.6, 0.97], [4.0, 0.98], [5.1, 0.95], [5.3, 0.86]],
            cabin: { foot: 1.6, front: [2.2, 1.37], top: [2.7, 1.44], rear: [3.35, 1.38], end: 3.95, inset: 0.22 },
            panes: [[1.95, 2.65], [2.73, 3.4]], doors: [1.75, 2.69, 3.45], handles: [2.45, 3.2],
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
            for (const d of [-0.1, DREAM]) b.box(-0.93, 0.93, 0.36, 0.5, z(d), z(d) + 0.1, CHROME, true);
            pair(b, 0.36, 0.5, 0.33, 0.58, z(-0.14), z(-0.04), CHROME);
            for (const y of [0.57, 0.63, 0.69]) b.box(-0.55, 0.55, y, y + 0.022, z(-0.03), z(0.02), CHROME);
            b.box(-0.012, 0.012, 0.93, 1.02, z(0.3), z(0.52), CHROME);
        },
    },
];

/** Which rare car `id` of this `kind` is, or -1: nearly all are not. */
export const rareOf = (kind: number, id: number): number => (ALL || mix(id % 999983, 7919) % ONE_IN === 0 ? (kind >> 4) % MODELS : -1);

const made: (CarModel | undefined)[] = [];
export function rareModel(i: number): CarModel {
    return made[i] ??= modelFrom(RARE[i]!.spec, (b, z) => RARE[i]!.more(b, RARE[i]!.spec, z));
}
/** The model a driving car is drawn with and bumped into. */
export function drivenModel(kind: number, id: number): CarModel {
    const r = rareOf(kind, id);
    return r < 0 ? carModels()[modelOf(kind, id)]! : rareModel(r);
}

/** The rare ones drawn: a fleet each, once there is one. */
export class RareFleets {
    readonly list: (Fleet | undefined)[] = [];
    constructor(private add: (f: Fleet) => void) {}
    of(i: number): Fleet {
        let f = this.list[i];
        if (!f) { f = this.list[i] = new Fleet(`rare: ${RARE[i]!.id}`, [rareModel(i).geo], vehicleMaterial, ALL ? { near: 40, mid: 40, far: 100 } : { near: 4, mid: 4, far: 12 }); this.add(f); }
        return f;
    }
    flush() { for (const f of this.list) f?.flush(); }
    dispose() { for (const f of this.list) { f?.root.removeFromParent(); f?.dispose(); } this.list.length = 0; }
}
