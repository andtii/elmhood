// What a tile tells the hall layer about a room people can walk into (see AGENTS.md "Halls").
// A tile exports `halls(tile)` from town/tiles/<id>/halls.ts, returning plain data in world
// coordinates; this folder draws the boards, notes and sliding doors and runs them.
import type { GenTile, Seat } from '@elmhood/town-kit';
import type { Pool } from '../swim/pool.ts';
import type { Cut } from '../world/ground/surf.ts';

export type V3 = [number, number, number];

/** A notice board on a wall. Notes are put up on it, and everyone sees them. */
export type HallBoard = {
    /** stable id, [a-z0-9_-]: the notes are stored under it */
    id: string;
    /** bottom-left corner, as seen standing in front of it */
    origin: V3;
    /** unit vector along the board, left to right as seen standing in front of it (horizontal) */
    right: V3;
    width: number;
    height: number;
};

/** A surface on a wall: where it is and how large, as a notice board's. */
export type Pane = Omit<HallBoard, 'id'>;

/**
 * Planeras (the magnet board with the planned wishes), Byggs nu (the queue display), Nytt (the big
 * screen): AGENTS.md section 41. Historiken: `history`, a part of the timeline wall (the parts are
 * filled in the order the tile lists them, oldest first), and `kiosk`, the screen of a standing
 * terminal where it is browsed (its pane is the screen; the layer stands it on the hall's floor).
 * The station's monitors: trains, the live map, buses (section 18).
 */
export type HallScreenKind = 'planned' | 'building' | 'news' | 'history' | 'kiosk' | 'trains' | 'now' | 'buses';
export type HallScreen = Pane & { kind: HallScreenKind };

/** A table with the middle of town on it, 1:500 and lying as the town does: what is new has a flag. */
export type HallModel = {
    /** the middle of the table, on the floor */
    centre: V3;
    /** unit vector (horizontal) that the model's east points along */
    east: V3;
};

/** A sliding glass door: two leaves that part when the player comes near. */
export type HallDoor = {
    /** the middle of the doorway at floor level, in the middle of the wall */
    centre: V3;
    /** unit vector along the wall (horizontal) */
    along: V3;
    width: number;
    height: number;
};

export type Hall = {
    id: string;
    /** shown in the HUD, e.g. "Vänthallen" */
    name: string;
    /** the floor: a convex polygon of [x, z], at floorY; inside it (below ceilingY) the view goes first-person */
    floor: [number, number][];
    floorY: number;
    ceilingY: number;
    boards: HallBoard[];
    doors: HallDoor[];
    screens?: HallScreen[];
    model?: HallModel;
    /** openings cut in the tile's generated fences, rails and hedges, so the way in is open */
    gaps?: { x: number; z: number; r: number }[];
    /** where one can sit (town-kit's `PubFurniture` lists them) */
    seats?: Seat[];
    /** where the terrain is left out, drawn and solid: a stairwell down to a cellar (inside the building only) */
    cuts?: Cut[];
    /** a swimming pool in its floor: drawn, solid and swum in by swim/ (its water, bottom, rim, lanes and springboards). The
     *  hall's building leaves a hole in its floor there, and `cuts` one in the ground. */
    pool?: Pool;
    /** a spot on the street before its way in, facing it: where a reload puts whoever was inside, and
     *  whoever ends up under its floor, when no sliding door of `doors` is its way in (a pub's swinging
     *  one, a cellar). A cellar's `ceilingY` reaches the floor above, so its stairs are inside too. */
    out?: { x: number; z: number; yaw: number };
    /** false: its building gets no place mark on the map for it (a school's sports hall with a game's
     *  court in it: the game's own mark at its door, games/spots.ts TABLE_DOORS, stands for it) */
    mark?: false;
};

export type HallsModule = { halls: (tile: GenTile) => Hall[] };
