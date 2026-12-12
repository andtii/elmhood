// What a tile tells the arcade layer (see AGENTS.md "Arcade"): the machines people walk up to and
// play, and the screens on its walls. A tile exports `arcade(tile)` from
// town/tiles/<id>/arcade.ts, plain data in world coordinates; this folder draws the machines,
// runs their screens and the games, and makes them solid.
import type { GenTile } from '@elmhood/town-kit';

/** How a machine is built: an upright cabinet, a wide four-player cabinet, an air hockey table, a
 *  pinball table, a sit-down racing seat, a skee-ball lane. */
export type MachineKind = 'upright' | 'quad' | 'table' | 'pinball' | 'racer' | 'lane';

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

export type Arcade = {
    id: string;
    name: string;
    machines: Machine[];
    screens: WallScreen[];
    /** where the arcade is, for the town map and the search: before its door, facing it */
    door: { x: number; z: number; yaw: number };
    /** inside it the machines' screens run (a polygon of world [x, z]) */
    near: { x: number; z: number; r: number };
};

export type ArcadeModule = { arcade: (tile: GenTile) => Arcade | null };
