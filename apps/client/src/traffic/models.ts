// The cars: eight shapes of no make in particular (vehicles/carBody.ts builds them, vehicles/fleet.ts
// draws them), in the colours Swedish cars have.
// Car frame: -z forward (like the players at yaw 0), x to the right, y up from the road.
import { Color, type BufferGeometry } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { MODELS, carLength, mix } from '@elmhood/traffic';
import { VehicleBuilder } from '../vehicles/builder.ts';
import { carBody, lampHeight, tailLamp, type CarSpec } from '../vehicles/carBody.ts';
import { vehicleMaterial } from '../vehicles/material.ts';
import { Fleet } from '../vehicles/fleet.ts';
import { whole } from '../world/slots.ts';

export type CarModel = {
    /** both models, near and far (vehicles/builder.ts) */
    geo: BufferGeometry;
    /** the right headlamp: to the side, up, and ahead of the middle */
    headlamp: V3;
    /** and the right tail lamp */
    tail: V3;
    len: number; width: number; height: number;
    wheelR: number;
};

/** The axles are this share of the length from the middle (ground.ts goes by it too). */
export const AXLES = 0.33;
export const axles = (len: number): [number, number] => [len * (0.5 - AXLES), len * (0.5 + AXLES)];

const HATCH = carLength(0), ESTATE = carLength(16), SALOON = carLength(32), VAN = carLength(48);
const saloon: CarSpec = {
    len: SALOON, width: 1.82, sill: 0.19, axles: axles(SALOON), wheel: { r: 0.33, w: 0.22, rim: 0.235, spokes: 5 },
    deck: [[0, 0.62], [0.07, 0.73], [0.3, 0.81], [1.2, 0.93], [3.7, 0.99], [4.2, 1.04], [4.62, 1.04], [4.7, 0.97]],
    cabin: { foot: 1.1, front: [1.95, 1.38], top: [2.6, 1.45], rear: [3.35, 1.39], end: 4.15, inset: 0.23 },
    panes: [[1.6, 2.5], [2.58, 3.45]], doors: [1.32, 2.54, 3.5], handles: [2.3, 3.25],
};
/** Two shapes for each of the simulation's four lengths (packages/traffic carLength). */
const SPECS: CarSpec[] = [
    { // a small hatchback
        len: HATCH, width: 1.74, sill: 0.19, axles: axles(HATCH), wheel: { r: 0.305, w: 0.2, rim: 0.205, spokes: 9 },
        deck: [[0, 0.63], [0.07, 0.75], [0.25, 0.82], [0.95, 0.93], [3.4, 1.0], [3.9, 0.98]],
        cabin: { foot: 0.85, front: [1.55, 1.41], top: [2.2, 1.49], rear: [3.35, 1.42], end: 3.8, inset: 0.21 },
        panes: [[1.28, 2.2], [2.28, 3.1]], doors: [1.05, 2.24, 3.0], handles: [2.0, 2.8],
    },
    { // a small car on high wheels
        len: HATCH, width: 1.79, sill: 0.24, axles: axles(HATCH), wheel: { r: 0.33, w: 0.21, rim: 0.23, spokes: 5 }, cladding: true, darkRoof: true,
        deck: [[0, 0.7], [0.06, 0.84], [0.22, 0.91], [0.9, 1.0], [3.5, 1.07], [3.9, 1.04]],
        cabin: { foot: 0.8, front: [1.45, 1.5], top: [2.1, 1.58], rear: [3.3, 1.5], end: 3.78, inset: 0.21 },
        panes: [[1.22, 2.15], [2.23, 3.05]], doors: [1.02, 2.19, 2.95], handles: [1.95, 2.75],
    },
    { // an estate
        len: ESTATE, width: 1.83, sill: 0.19, axles: axles(ESTATE), wheel: { r: 0.33, w: 0.22, rim: 0.23, spokes: 7 }, rails: true, tallLamps: true,
        deck: [[0, 0.63], [0.07, 0.76], [0.3, 0.84], [1.15, 0.94], [4.2, 1.0], [4.6, 0.98]],
        cabin: { foot: 1.05, front: [1.85, 1.41], top: [2.6, 1.49], rear: [4.2, 1.42], end: 4.52, inset: 0.22 },
        panes: [[1.5, 2.45], [2.53, 3.4], [3.48, 4.12]], doors: [1.28, 2.49, 3.42], handles: [2.25, 3.18],
    },
    { // an SUV
        len: ESTATE, width: 1.9, sill: 0.26, axles: axles(ESTATE), wheel: { r: 0.365, w: 0.24, rim: 0.255, spokes: 5 }, cladding: true, mouth: true, rails: true,
        deck: [[0, 0.74], [0.06, 0.9], [0.25, 0.98], [1.1, 1.07], [4.2, 1.13], [4.6, 1.1]],
        cabin: { foot: 1.0, front: [1.72, 1.58], top: [2.5, 1.67], rear: [4.1, 1.59], end: 4.5, inset: 0.21 },
        panes: [[1.45, 2.4], [2.48, 3.35], [3.43, 3.98]], doors: [1.22, 2.44, 3.38], handles: [2.2, 3.12],
    },
    saloon,
    { ...saloon, taxi: true },
    { // a van
        len: VAN, width: 1.98, sill: 0.24, axles: axles(VAN), wheel: { r: 0.345, w: 0.23, rim: 0.21, spokes: 9 }, van: true, mouth: true, tallLamps: true,
        deck: [[0, 0.74], [0.06, 0.96], [0.2, 1.05], [0.8, 1.18], [5.3, 1.2]],
        cabin: { foot: 0.72, front: [1.42, 2.06], top: [2.0, 2.22], rear: [5.12, 2.18], end: 5.24, inset: 0.13 },
        panes: [[1.15, 2.0]], doors: [1.0, 2.1, 3.4], handles: [1.85, 2.2],
    },
    { // a pickup
        len: VAN, width: 1.9, sill: 0.3, axles: axles(VAN), wheel: { r: 0.385, w: 0.25, rim: 0.23, spokes: 5 }, cladding: true, mouth: true, bed: [3.5, 5.22],
        deck: [[0, 0.78], [0.06, 0.94], [0.25, 1.02], [1.3, 1.1], [3.4, 1.12], [5.3, 1.12]],
        cabin: { foot: 1.2, front: [1.9, 1.67], top: [2.5, 1.76], rear: [3.22, 1.68], end: 3.42, inset: 0.22 },
        panes: [[1.65, 2.45], [2.53, 3.12]], doors: [1.45, 2.49, 3.3], handles: [2.25, 3.05],
    },
];
/** The taxi among them: what a player drives too (taxi/). */
export const TAXI = SPECS.findIndex((s) => s.taxi);
/** How many of a length's cars have the first of its two shapes. */
const FIRST = [0.64, 0.58, 0.88, 0.68];

/** Paint, and how many of a hundred cars have it. */
const PAINTS: [string, number][] = [
    ['#f2f2ee', 17], ['#16171a', 13], ['#24262a', 8], ['#4b4f54', 13], ['#70757a', 9], ['#a9adb0', 12], ['#c3c4c2', 4],
    ['#1f3050', 7], ['#3d5f86', 4], ['#7d1f22', 4], ['#a3262a', 3], ['#4a4038', 2], ['#b3a58d', 2], ['#2f4438', 2],
];
const PAINT = PAINTS.map(([h]) => new Color(h));
const TOTAL = PAINTS.reduce((n, [, w]) => n + w, 0);

/** A model from its numbers, and what `more` adds to it near by (`z`: from metres back from the nose). */
export const modelFrom = (s: CarSpec, more?: More): CarModel => whole(modelParts(s, more));
type More = (b: VehicleBuilder, z: (d: number) => number) => void;
/** The same in parts of a few ms, for one made while the game runs. */
export function* modelParts(s: CarSpec, more?: More, livery: VehicleBuilder['livery'] = null): Generator<void, CarModel> {
    const b = new VehicleBuilder();
    b.livery = livery;
    carBody(b, s);
    if (more) { b.into = 'near'; more(b, (d) => d - s.len / 2); }
    return { geo: yield* b.geometryParts(), headlamp: [s.face?.lamp[0] ?? s.width * 0.3, lampHeight(s), -s.len / 2], tail: [...tailLamp(s), s.len / 2], len: s.len, width: s.width, height: s.cabin.top[1], wheelR: s.wheel.r };
}

let models: CarModel[] | null = null;

let making: Generator<void, CarModel[]> | null = null;
function* allOfThem(): Generator<void, CarModel[]> {
    const out: CarModel[] = [];
    for (const s of SPECS) { out.push(yield* modelParts(s)); yield; }
    return out;
}

/** The car models, two for each of the simulation's types (`kind >> 4`); what isn't made yet is made now. */
export const carModels = (): CarModel[] => models ??= whole(making ??= allOfThem());

/** Makes the car models for about `ms`, one part at least: true once all are made. (All at once took a phone a third of a second.) */
export function someCarModels(ms: number, now: () => number = () => performance.now()): boolean {
    const t0 = now();
    while (!models) {
        const s = (making ??= allOfThem()).next();
        if (s.done) models = s.value;
        else if (now() - t0 >= ms) return false;
    }
    return true;
}
/** Are they all made? */
export const carsMade = () => !!models;

const draw = (kind: number, id: number, salt: number) => (mix(id % 999983, kind * 4 + salt) % 9973) / 9973;
/** Which model car `id` (or a parking bay's seed) of this `kind` is: everyone sees the same. */
export function modelOf(kind: number, id: number): number {
    const t = (kind >> 4) % MODELS;
    return t * 2 + (draw(kind, id, 0) < FIRST[t]! ? 0 : 1);
}
export function paintOf(kind: number, id: number): Color {
    let left = draw(kind, id, 1) * TOTAL, i = 0;
    while (i < PAINTS.length - 1 && (left -= PAINTS[i]![1]) >= 0) i++;
    return PAINT[i]!;
}
/** Its number plate's draw. */
export const seedOf = (kind: number, id: number) => draw(kind, id, 2);

/** Whether somebody sits beside its driver: in about one of three. */
export const besideOf = (kind: number, id: number) => draw(kind, id, 3) < 0.35;

let fleet: Fleet | null = null;
/** Every car drawn, driving and parked. */
export const carFleet = (): Fleet => fleet ??= new Fleet('cars', carModels().map((m) => m.geo), vehicleMaterial, { near: 80, mid: 80, far: 340 });
