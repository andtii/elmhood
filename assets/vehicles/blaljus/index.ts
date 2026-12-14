// Blåljus: the emergency vehicles of Blåljushuset (tile -3_-5): a fire engine (släckbil), a
// turntable ladder (höjdfordon) and a police car. Built with the vehicles' own builder
// (apps/client/src/vehicles), so they are drawn, lit, sway and turn their wheels as the cars and
// buses do: one Fleet, one draw call per model, near and far. A tile parks them by pushing them into
// `emergencyFleet()`; a game or a driver can push them every frame like the traffic does.
import { Color, type BufferGeometry } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { VehicleBuilder } from '../../../apps/client/src/vehicles/builder.ts';
import { Fleet } from '../../../apps/client/src/vehicles/fleet.ts';
import { vehicleMaterial } from '../../../apps/client/src/vehicles/material.ts';
import { fireEngine, LADDER, TENDER } from './fireEngine.ts';
import { policeCar } from './policeCar.ts';

/** Which model: the index into `emergencyModels()` and the fleet. */
export const FIRE_ENGINE = 0, TURNTABLE_LADDER = 1, POLICE_CAR = 2;

export type EmergencyModel = {
    /** both models, near and far (vehicles/builder.ts) */
    geo: BufferGeometry;
    /** the paint each is pushed with: fire red, police white */
    paint: Color;
    len: number; width: number; height: number;
    /** front and rear axle z (-z is forward) */
    axles: [number, number];
    wheelR: number;
    /** the right headlamp: to the side, up, and ahead of the middle */
    headlamp: V3;
};

/** Swedish rescue red, and the police's white. */
export const FIRE_RED = new Color('#b3161b'), POLICE_WHITE = new Color('#f3f4f1');

/** How each model is made, in the order of the indices above. */
const MAKERS: [Color, (b: VehicleBuilder) => Omit<EmergencyModel, 'geo' | 'paint'>][] = [
    [FIRE_RED, (b) => fireEngine(b, TENDER)],
    [FIRE_RED, (b) => fireEngine(b, LADDER)],
    [POLICE_WHITE, (b) => policeCar(b)],
];
const made: EmergencyModel[] = [];
function makeNext(): EmergencyModel {
    const [paint, build] = MAKERS[made.length]!;
    const b = new VehicleBuilder();
    const m = build(b);
    const model = { ...m, geo: b.geometry(), paint };
    made.push(model);
    return model;
}

/** Makes the next model not made yet, if any (each is a stall of its own: one a frame keeps them
 *  short); true once all three are there. */
export function emergencyModelsStep(): boolean {
    if (made.length < MAKERS.length) makeNext();
    return made.length === MAKERS.length;
}

/** The three models, built once (those not made yet by `emergencyModelsStep`, now). */
export function emergencyModels(): EmergencyModel[] {
    while (made.length < MAKERS.length) makeNext();
    return made;
}

let fleet: Fleet | null = null;
/** Every emergency vehicle drawn: a few of each, near and far. */
export const emergencyFleet = (): Fleet => fleet ??= new Fleet('blaljus', emergencyModels().map((m) => m.geo), vehicleMaterial, { near: 6, far: 6 });
