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

let models: EmergencyModel[] | null = null;
/** The three models, built once. */
export function emergencyModels(): EmergencyModel[] {
    if (models) return models;
    const make = (paint: Color, build: (b: VehicleBuilder) => Omit<EmergencyModel, 'geo' | 'paint'>): EmergencyModel => {
        const b = new VehicleBuilder();
        const m = build(b);
        return { ...m, geo: b.geometry(), paint };
    };
    models = [
        make(FIRE_RED, (b) => fireEngine(b, TENDER)),
        make(FIRE_RED, (b) => fireEngine(b, LADDER)),
        make(POLICE_WHITE, (b) => policeCar(b)),
    ];
    return models;
}

let fleet: Fleet | null = null;
/** Every emergency vehicle drawn: a few of each, near and far. */
export const emergencyFleet = (): Fleet => fleet ??= new Fleet('blaljus', emergencyModels().map((m) => m.geo), vehicleMaterial, { near: 6, far: 6 });
