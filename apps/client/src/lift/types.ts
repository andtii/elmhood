// What a tile tells the lift layer about a lift (see AGENTS.md "Lifts"). A tile exports
// `lifts(tile)` from town/tiles/<id>/lifts.ts, returning plain data in world coordinates; this
// folder draws the car and the doors, moves the car and carries whoever stands in it.
//
// The tile draws the shaft (its tower, glass, frame) and its collider, and leaves a doorway
// `doorWidth` × `doorHeight` in the shaft wall at every stop, on that stop's side, in the plane
// `depth / 2 + SHAFT_GAP` from the car's middle. The lift layer fills that doorway with the
// landing doors (solid while they are shut) and draws the car inside the shaft.
import type { GenTile } from '@elmhood/town-kit';

/** From the car's inside wall to the inner face of the shaft wall, where the landing doors are (m). */
export const SHAFT_GAP = 0.15;

/** One stop of a lift, bottom to top. */
export type LiftStop = {
    /** the landing's floor height outside the door (world y): the car's floor stops flush with it */
    y: number;
    /** the side of the car the doors open on at this stop: 1 = the car's front, -1 = its back */
    side: 1 | -1;
    /** the stop's name on the car's panel, e.g. "Perrong 1", "Bron" */
    name: string;
};

export type Lift = {
    /** stable id, [a-z0-9_-] */
    id: string;
    /** the middle of the car's floor in plan (world x, z) */
    x: number;
    z: number;
    /** unit vector (horizontal, world x and z) the car's front faces: out through a side 1 door */
    front: [number, number];
    /** inside of the car: across the door wall, and front to back (m) */
    width: number;
    depth: number;
    /** inside height of the car (m) */
    height: number;
    /** the doorway: width and height (m), centred on the door wall */
    doorWidth: number;
    doorHeight: number;
    /** bottom to top, at least two */
    stops: LiftStop[];
    /** the car's side walls (not the door walls) of glass instead of brushed steel */
    glass?: boolean;
};

export type LiftsModule = { lifts: (tile: GenTile) => Lift[] };
