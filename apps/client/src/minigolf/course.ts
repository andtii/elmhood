// Bangolf (minigolf): what a hole is made of, and what a tile says about a course. A hole is drawn
// in its own frame, metres: x to the right, y ahead from the tee end, h up from the lane's floor. It is
// one or more DECKS: floors at a height, each with its edge (walls, or open: over it the ball rolls on
// to the deck beside, or falls), and on them zones (what the floor is and how it slopes), posts, pads,
// things that move on the clock, rides (ways in three dimensions the ball follows) and the cup.
// sim.ts plays it, holes/hNN.ts is one hole, docs/design/minigolf.md the plan of them all.
//
// A tile places a course: town/tiles/<id>/minigolf.ts exports `course(tile)` (plain data, world
// coordinates), found by path like halls (see AGENTS.md "Bangolf").
import type { GenTile } from '@elmhood/town-kit';

export type P2 = [number, number];
/** x, y and the height. */
export type P3 = [number, number, number];
/** An axis-aligned box in a hole's frame: x0, y0, x1, y1. */
export type Box = [number, number, number, number];
/** A circle in a hole's frame: x, y, r. */
export type Circle = [number, number, number];

/** On during the first `on` seconds of every `period` of the shared clock (moved on by `phase`). */
export type Clock = { period: number; on: number; phase?: number };
/** Only there once switch `on` has been set off, `after` seconds later, for `for` seconds (left out: from
 *  then on); `not`: there until then. */
export type When = { on: string; after?: number; for?: number; not?: boolean };
/** Thrown in an arc that comes down at `to`, its highest point at height `top`. */
export type Throw = { to: P3; top: number };

/**
 * What the floor of a deck is and how it lies. What it is:
 * - `sand`, `snow`: slow; `ice`: hardly slows; `water`: the ball is lost, back to where it was hit from (+1);
 * - `boost`: a conveyor, pushing at (ax, ay) m/s²;
 * - `wind`: pushes at (ax, ay) and lifts at `up` m/s² whatever is under height `top`, in the air too (gravity is 9.8);
 * - `sway`: a floor afloat, rocking: it pushes at up to (ax, ay) m/s² and as much the other way, there and back once every `period` s;
 * - `turn`: a disc that turns, once round every `period` s (below 0: clockwise);
 * and how it lies, all of them added together:
 * - `ramp`: the floor rises by `rise` across the box along x or y (beyond its far edge it stays up);
 * - `rise`: the same in any direction and without a kink: up by `h` (or down) from the line across `from` to the one across `to`, level beyond both;
 * - `ridge`: a smooth back across the floor, `h` high half way between `from` and `to`, nothing at them and beyond;
 * - `hill`: a smooth bump (`h` > 0) or bowl (`h` < 0) of radius r;
 * - `funnel`: ever steeper towards its middle, `h` deep;
 * - `climb`: rises evenly by `rise` along `line`, from its first point to its last (a lane that winds upwards);
 * - `trough`: rises by `h` at `r` metres to either side of `line`, a bobsleigh run (its banks turn the ball). `ends`: the banks grow over so many metres
 *   from either end of the line and there are none beyond it (left out: they go on past its ends).
 */
export type Zone =
    | { k: 'sand' | 'snow' | 'ice' | 'water'; box?: Box; c?: Circle }
    | { k: 'boost'; box: Box; ax: number; ay: number; when?: When }
    | { k: 'wind'; box?: Box; c?: Circle; ax: number; ay: number; up: number; top: number; clock?: Clock }
    | { k: 'sway'; box: Box; ax: number; ay: number; period: number; phase?: number }
    | { k: 'turn'; c: Circle; period: number }
    | { k: 'ramp'; box: Box; along: 'x' | 'y'; rise: number }
    | { k: 'rise' | 'ridge'; from: P2; to: P2; h: number }
    | { k: 'hill' | 'funnel'; c: Circle; h: number }
    | { k: 'climb'; line: P2[]; rise: number }
    | { k: 'trough'; line: P2[]; r: number; h: number; ends?: number };

/**
 * A floor. `ring`: its edge (the first point isn't repeated), a wall all round but along the edges in `open`
 * (edge i goes from point i to the next). Two decks that meet: the edge is open in both, at the same height,
 * with the same two points in both rings. `h`: how high it lies. `legs`: it stands on legs, so the ball can roll under it (else it is solid
 * down to the ground, and its side stops the ball). `clock`: there only while that is on (a ferry, a drawbridge). No ball is left lying
 * on such a floor: it waits, and falls when the floor goes, so let it lean (a `ramp`) towards where one is going.
 * `drain`: a round hole in it, wherever a ride goes down through the floor. Only drawn: a ride's mouth wider than it takes the ball, always
 * (no `need`, `most` or `clock`), or the ball would roll over the hole.
 */
export type Deck = {
    id: string; ring: P2[]; h?: number;
    open?: number[]; walls?: P2[][]; zones?: Zone[];
    legs?: boolean; when?: When; clock?: Clock; drain?: Circle;
};

/** A round post, `tall` m high. `kick`: throws the ball off at so many m/s at least. `id`: a switch too;
 *  with `need` only for a ball that hits it at so many m/s, a softer one is told as `<id>:soft`. `through` (with an `id`): hit so, it gives way
 *  and is gone for that ball, which goes straight on with this share (0..1) of its speed; a softer one bounces. For the next putts too when its id is in `keeps`. */
export type Post = { at: P2; r: number; tall?: number; deck?: string; kick?: number; id?: string; need?: number; through?: number; when?: When };

/** A place that throws the ball up as it rolls over it, always or while its clock is on. A switch by its id. */
export type Pad = { id: string; c: Circle; deck?: string; clock?: Clock; throw: Throw; when?: When };

/** A place on the floor that is a switch: set off when the ball rolls over it. */
export type Plate = { id: string; c: Circle; deck?: string };

/**
 * Something on the lane that moves by the clock (seconds), a capsule `len` long either side of its
 * middle (0: a round thing) and `r` thick, turned `ang` radians from the x axis:
 * - `sine`: back and forth between p0 and p1 every `period`;
 * - `run`: from p0 to p1 during the first `on` seconds of each period, gone the rest of it (a train);
 * - `gate`: at p0 during the first `on` seconds of each period, gone the rest (a barrier down, a rabbit up);
 * - `spin`: turning about p0 once a period, with `arms` arms through the middle; with an `orbit`, riding round p0 so many metres from it,
 *   as what stands on a carousel (`ang`: where on its round it begins);
 * - `swing`: about p0, `amp` radians to either side of `ang` and back every period (a pendulum, a bat).
 * It stands on `deck` (else on the first), `tall` m high: a ball in the air passes over it.
 * `id`: a switch, set off when the ball hits it. `look` says what it is drawn as.
 */
export type Mover = {
    k: 'sine' | 'run' | 'gate' | 'spin' | 'swing';
    p0: P2; p1?: P2;
    len: number; r: number; ang?: number; amp?: number;
    period: number; phase?: number; on?: number; arms?: number; orbit?: number;
    deck?: string; tall?: number; when?: When; id?: string;
    look: string;
};

/**
 * A ride: rolling into its mouth (a circle on `deck`), the ball follows a smooth way through the points
 * of `ways[0]` (the first is where it is taken in) and is let go at the end, on or over a deck. With several ways it takes
 * number floor(t / every) of them. By its own speed and weight, uphill slower, and back out if it doesn't
 * make it; or, with `carry`, taken along at so many m/s (a lift, a wagon, a crane).
 * `until`: carried only so many metres of the way, then on by its own weight (a lift, then a slide): `<id>:free` is set off there.
 * `clock`: the mouth is open only then. `leaves`: it waits at the start until the beginning of that clock's next period.
 * `need`: slower than this it isn't taken in; `most`: faster than this it rolls on over the mouth. `drag`: how it slows (m/s², 0.3). `out`: its speed when let go; `throws`: thrown instead,
 * number floor(t / every) of them as it leaves; with several ways, the one with its way's number (a cannon that fires as it pointed when the ball rolled in,
 * however long the fuse burns). The ball is seen all the way, and a ride is short (6 s at most: the others wait). A switch by its id when it begins, by `<id>:end` when it is over.
 */
export type Ride = {
    id: string; mouth: Circle; deck?: string;
    ways: P3[][]; every?: number;
    carry?: number; until?: number; clock?: Clock; leaves?: Clock;
    need?: number; most?: number; drag?: number; out?: number; throws?: Throw[];
    when?: When;
};

/** A switch that is set off when `n` (all, left out) of the switches in `of` have been. */
export type Sum = { id: string; of: string[]; n?: number };

/**
 * A tunnel: a ball rolling into the mouth (circle `a`, radius `ar`) comes out at a `to` heading
 * `dir` (radians from +y towards +x) with `keep` of its speed. With several `to` it goes to
 * to[floor(t / every) % n] (pipes that change). Slower than `need` m/s it rolls back out instead.
 * (The holes of the first course; a new one has a ride, which one sees.)
 */
export type Tunnel = { a: P2; ar: number; to: { b: P2; dir: number }[]; every?: number; keep?: number; need?: number; look: string };

/** A putt of a way: the aim (radians from +y towards +x), the speed (m/s) and the clock (s) it is hit at. */
export type Putt = { aim: number; v: number; t: number };

/** The camera over the hole before the first putt: from `eye` looking at `at`, `s` seconds to the next. */
export type View = { eye: P3; at: P3; s: number };

export type Hole = {
    n: number;
    name: string;
    /** what is drawn round it (deco.ts) and its colours */
    theme: string;
    par: number;
    /** one line of help, under the hole's name */
    tip?: string;
    /** a plain straight putt may go in (at most two holes of the course) */
    easy?: boolean;
    /** its floors; the tee lies on the first, the cup on `cupDeck` (left out: the first) */
    decks?: Deck[];
    cupDeck?: string;
    pads?: Pad[];
    plates?: Plate[];
    rides?: Ride[];
    sums?: Sum[];
    /** the switches that stay set for the player's next putts here (at most 8) */
    keeps?: string[];
    /** the opening flight over it, ending behind the ball */
    opening?: View[];
    /** two ways played through (holes.test.ts): the safe one within par, the daring one a stroke better, with the big moment (a switch) in it */
    ways?: { safe: Putt[]; daring: Putt[]; moment: string };
    /** the first course's holes: closed rings of walls, all on the floor, instead of decks */
    rings?: P2[][];
    /** walls inside the lane: open polylines */
    walls?: P2[][];
    /** round posts */
    posts?: (Circle | Post)[];
    /** each post plays a note when hit */
    notes?: boolean;
    zones?: Zone[];
    movers?: Mover[];
    tunnels?: Tunnel[];
    tee: P2;
    cup: P2;
    /** a lane that winds: a lie is pointed along the line of play, as far as one sees, not at the flag, with strength for the whole way and its climb */
    winds?: boolean;
    /** the strength (m/s) a putt from the tee is set to at first, where the whole lane leans against one and the usual one only rolls back;
     *  it is then pointed at `line`'s second point, on a lane that `winds` too */
    teeV?: number;
    /** the strength (m/s) set at first for a ball that lies by each leg of `line` (the first: from its first point to its second), where the way on
     *  takes more than one can reckon from its length and climb (round a spiral, along a bank); left out, or a leg's 0: as reckoned */
    legV?: number[];
    /** the line of play from the tee to the cup (the sign's length, and what the solver follows) */
    line: P2[];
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
