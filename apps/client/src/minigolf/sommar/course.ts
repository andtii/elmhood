// Bangolf (minigolf): what a hole is made of, and what a tile says about a course. A hole is drawn
// in its own frame, metres: x to the right, y ahead from the tee end (the line of play goes up y).
// Its lane is one or more closed rings of walls; inside are posts, zones (sand, ice, water,
// conveyors, ramps, hills), things that move on the clock, tunnels and the cup. The ball rolls
// in the plane (sim.ts); heights only tilt it (ramps, hills) and lift it where it is drawn.
//
// A tile places a course: town/tiles/<id>/minigolf.ts exports `course(tile)` (plain data, world
// coordinates), found by path like halls (see AGENTS.md "Bangolf").
import type { GenTile } from '@elmhood/town-kit';

export type P2 = [number, number];
/** An axis-aligned box in a hole's frame: x0, y0, x1, y1. */
export type Box = [number, number, number, number];
/** A circle in a hole's frame: x, y, r. */
export type Circle = [number, number, number];

/**
 * What lies on the lane where it isn't felt:
 * - `sand`, `snow`: slow; `ice`: hardly slows; `water`: the ball is lost, back to where it was hit from (+1);
 * - `boost`: a conveyor or a blast of sound, pushing at (ax, ay) m/s²;
 * - `ramp`: the floor rises by `rise` across the box along x or y (beyond its far edge it stays up);
 * - `hill`: a smooth bump (`h` > 0) or bowl (`h` < 0) of radius r.
 * - `sway`: a floor afloat, rocking from side to side: it pushes at up to `a` m/s² along x, there and back once a `period`.
 */
export type Zone =
    | { k: 'sand' | 'snow' | 'ice'; box?: Box; c?: Circle }
    | { k: 'water'; box?: Box; c?: Circle; ferry?: Ferry }
    | { k: 'sway'; box: Box; a: number; period: number; phase?: number }
    | { k: 'boost'; box: Box; ax: number; ay: number }
    | { k: 'ramp'; box: Box; along: 'x' | 'y'; rise: number }
    | { k: 'hill'; c: Circle; h: number };

/** A ferry over water: it lies there the first `on` seconds of each `period`, its deck leaning so that a ball rolls on along +y at `ay` m/s². */
export type Ferry = { period: number; on: number; ay: number };

/**
 * The lie of the land on a lane out of doors (sommar/), smooth all over, each added to the others:
 * - `rise`: up by `h` from the line through `from` to the one through `to` (across the way between them), and it stays up;
 * - `ridge`: over a back `h` high (or down through a dip, `h` < 0) between the same two lines;
 * - `trough`: the sides lie `h` higher than the middle, at `w` m from the line x = `x`, between y0 and y1 (eased in and out over 0.6 m): it leads the ball in;
 * - `ledge`: beyond y the ground lies `h` lower, straight down: the ball falls over it, and can't get up again.
 */
export type Shape =
    | { k: 'rise' | 'ridge'; from: P2; to: P2; h: number }
    | { k: 'trough'; x: number; w: number; y0: number; y1: number; h: number }
    | { k: 'ledge'; y: number; h: number };

/**
 * Something on the lane that moves by the clock (seconds), a capsule `len` long either side of its
 * middle (0: a round thing) and `r` thick, turned `ang` radians from the x axis:
 * - `sine`: back and forth between p0 and p1 every `period`;
 * - `run`: from p0 to p1 during the first `on` seconds of each period, gone the rest of it (a train);
 * - `gate`: at p0 during the first `on` seconds of each period, gone the rest (a barrier down, a rabbit up);
 * - `spin`: turning about p0 once a period, with `arms` arms through the middle.
 * `look` says what it is drawn as.
 */
export type Mover = {
    k: 'sine' | 'run' | 'gate' | 'spin';
    p0: P2; p1?: P2;
    len: number; r: number; ang?: number;
    period: number; phase?: number; on?: number; arms?: number;
    look: string;
};

/**
 * A tunnel: a ball rolling into the mouth (circle `a`, radius `ar`) comes out at a `to` heading
 * `dir` (radians from +y towards +x) with `keep` of its speed. With several `to` it goes to
 * to[floor(t / every) % n] (pipes that change). Slower than `need` m/s it rolls back out instead
 * (a loop, a ramp into the tower).
 */
export type Tunnel = { a: P2; ar: number; to: { b: P2; dir: number }[]; every?: number; keep?: number; need?: number; look: string };

export type Hole = {
    n: number;
    name: string;
    /** what is drawn round it (deco.ts) and its colours */
    theme: string;
    par: number;
    /** the lane: closed rings of walls (the first point is not repeated) */
    rings: P2[][];
    /** walls inside the lane: open polylines */
    walls?: P2[][];
    /** round bumpers; `notes`: each plays a note when hit */
    posts?: Circle[];
    notes?: boolean;
    zones?: Zone[];
    /** hills and drops: on a lane that has any the ball also leaves the ground, over a crest or a ledge */
    land?: Shape[];
    movers?: Mover[];
    tunnels?: Tunnel[];
    tee: P2;
    cup: P2;
    /** the line of play from the tee to the cup (the sign's length, and what the solver follows) */
    line: P2[];
    /** the lane winds along `line`: one is pointed at the last of it one can see, not straight at the flag */
    winds?: boolean;
};

/** Where a hole of a course lies in the world: its frame's origin and which way its +y faces
 *  (`yaw` as the player's: forward is (−sin yaw, −cos yaw)), and the floor's height there. */
export type HolePlace = { n: number; x: number; z: number; yaw: number; y: number };

/** A room the course is in (a basement): a rectangle in a frame, its floor and ceiling. */
export type Room = {
    /** the frame: the corner it is measured from, its angle (town-kit LocalFrame) */
    cx: number; cz: number; angle: number;
    u0: number; u1: number; v0: number; v1: number;
    floorY: number; ceilingY: number;
};

/** A door between two places: the prompt shows standing within 1.6 m of (x, z); it takes you to `to`. */
export type Passage = { x: number; y: number; z: number; to: { x: number; y: number; z: number; yaw: number }; text: string };

export type Course = {
    id: string;
    name: string;
    room?: Room;
    /** the door down to it (x, z on the wall it is in, facing `yaw`), and the ground there */
    entrance?: { x: number; z: number; yaw: number; y: number };
    passages: Passage[];
    /** where the round starts: the counter by the stairs */
    start: { x: number; y: number; z: number };
    holes: HolePlace[];
};

export type CourseModule = { course: (tile: GenTile) => Course | null };
