// What a tile tells the arcade layer (see AGENTS.md "Arcade"): the machines people walk up to and
// play, and the screens on its walls. A tile exports `arcade(tile)` from
// town/tiles/<id>/arcade.ts, plain data in world coordinates; this folder draws the machines,
// runs their screens and the games, and makes them solid.
import type { GenTile } from '@elmhood/town-kit';

/** How a machine is built: an upright cabinet, a wide four-player cabinet, an air hockey table, a
 *  pinball table, a sit-down racing seat, a skee-ball lane, an electronic dartboard on a wall (its
 *  foot against the wall, played from the throwing line 2.4 m out). */
export type MachineKind = 'upright' | 'quad' | 'table' | 'pinball' | 'racer' | 'lane' | 'dart';

export type Machine = {
    /** stable within the arcade, [a-z0-9-] */
    id: string;
    kind: MachineKind;
    /** which game it plays (games/index.ts) */
    game: string;
    /** the middle of its foot, world metres; y the floor */
    x: number; y: number; z: number;
    /** the unit vector its front faces (where the player stands), horizontal */
    fx: number; fz: number;
    /** the colour of its trim and marquee light */
    trim: string;
};

/** A screen on a wall: shows a game's attract loop, or the day's best scores. */
export type WallScreen = {
    /** bottom-left corner as seen standing in front of it, world */
    x: number; y: number; z: number;
    /** unit vector along it, left to right as seen from the front (horizontal) */
    rx: number; rz: number;
    w: number; h: number;
    show: string;   // a game's id, or 'scores'
};

export type XZ = [number, number];

/** Somewhere a guest can be: on a seat (`y` its height over the floor), or standing at a table
 *  with a drink. Facing (fx, fz), the floor `floor` (world y). */
export type GuestSpot = { x: number; z: number; floor: number; fx: number; fz: number; kind: 'stool' | 'sofa' | 'table' | 'machine'; y: number };

/** The people who work in an arcade, and where its guests sit and stand (crew.ts). */
export type Crew = {
    /** a round bar: its middle, the floor, the radius its bartenders walk round at, how many */
    bar?: { x: number; z: number; floor: number; r: number; staff: number };
    /** the DJ's place behind the decks, facing (fx, fz), from `from` to `to` o'clock (town hours;
     *  `to` < `from` runs past midnight) */
    dj?: { x: number; z: number; floor: number; fx: number; fz: number; from: number; to: number };
    /** the floor staff's rounds: a way along the hall (`arc`), and from its point `at` the ways in
     *  (`pts`) to where they stop and look at a machine, facing (fx, fz) */
    floor?: { y: number; arc: XZ[]; spurs: { at: number; pts: XZ[]; fx: number; fz: number }[]; staff: number };
    /** where guests sit and stand (the machines' own places come from the machines) */
    spots: GuestSpot[];
};

export type Arcade = {
    id: string;
    name: string;
    machines: Machine[];
    screens: WallScreen[];
    /** who works there and where guests go; none: nobody */
    crew?: Crew;
    /** where the arcade is, for the town map and the search: before its door, facing it */
    door: { x: number; z: number; yaw: number };
    /** inside it the machines' screens run (a polygon of world [x, z]) */
    near: { x: number; z: number; r: number };
};

export type ArcadeModule = { arcade: (tile: GenTile) => Arcade | null };
