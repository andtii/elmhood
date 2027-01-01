// Kommunhuset's lobby, Idéverkstan: the numbers shared by building.tsx (the front's openings, the
// steps, the collider), lobby.ts (the room as drawn) and ../../halls.ts (the room, board and doors).
import type { GenBuilding } from '@elmhood/town-kit';

// the building's frame: u runs east (into the house from the square), v south, y up from its base.
// West wing u ∈ [UW0, UW1], v ∈ [VN, VS]
export const UW0 = -28.59, UW1 = -13.2, VN = -18.1, VS = 18.1;
/** The square outside the steps, above the building's base (the terrain 3 m out from the portal). */
export const Z0 = -0.674;
/** The ground floor above the square. */
export const PL = 0.9;

/** The front's eleven window bays: a runs along it from its north end. */
export const BAY = (VS - VN) / 11;
export const bayAt = (i: number) => (i + 0.5) * BAY;

/** The doorways in the stone portal (bays 4 and 6), the glazed panel between them and the windows either side (bays 3 and 7). */
export const DOOR = { bays: [4, 6], w: 1.5, h: 2.55 } as const;
export const PANEL = { w: 1.3, y: 0.35, h: 2.2 } as const;
export const WINDOW = { w: 1.6, y: 0.75, h: 1.85 } as const;

/**
 * The room: bays 3 to 7, behind a front wall WALL thick. x runs along the front (south), z towards
 * the square, both from the middle of the floor: x ∈ ±hw, z ∈ ±hd.
 */
export const WALL = 0.3;
export const ROOM = { hw: 8.25, hd: 4.7, floor: Z0 + PL, height: 3.0 } as const;
/** u at the middle of the floor. */
export const ROOM_U = UW0 + WALL + ROOM.hd;

/** Idéväggen, on the north end wall: its middle (z), its size and its foot above the floor. */
export const BOARD = { z: 0.4, width: 6, height: 2.1, y: 0.62 } as const;

/**
 * Where the wishes are on their way (AGENTS.md section 41), each from its bottom left corner: Planeras
 * on the rear wall, Nytt on the south end wall, Byggs nu hanging over the counter.
 */
export const PLANNED = { x: 3.0, width: 3.2, height: 2, y: 0.7 } as const;
export const NEWS = { z: 0.5, width: 4.5, height: 2.53, y: 0.32 } as const;
export const BUILDING = { x: -1.9, z: -2.95, width: 4.4, height: 0.99, y: 1.9 } as const;
/** The table with the town on it: its middle, and its size as the client draws it (hall/townModel.ts). */
export const MODEL = { x: 0.9, z: 1.0, w: 2.22, d: 3.22, h: 0.86 } as const;

/**
 * Historiken, the room south of the lobby: behind the front's bays 8 to 10 and the south gable, as
 * deep and high as the lobby, through glass doors in the lobby's south wall. In the lobby's frame:
 * x from X0 to X1 (the partition between is PART thick), z ±ROOM.hd. Its frame (historiken.ts)
 * has its middle at HX, x ±HW.
 */
export const PART = 0.2, X0 = ROOM.hw + PART, X1 = VS - 0.35;
export const HX = (X0 + X1) / 2, HW = (X1 - X0) / 2;
/** The doorway in the partition, near the rear wall (z its middle). */
export const HDOOR = { z: -3.25, w: 1.3, h: 2.3 } as const;
/** The south gable's ground-floor windows: their middles (z) and size, as building.tsx draws them from outside. */
export const GABLE = { z: [1.6, -2.7], w: 1.2, h: 1.5, y: 0.75 } as const;
/**
 * The timeline wall (the client draws it, AGENTS.md section 41): along the partition from the front
 * to the doorway, then along the rear wall to the gable; its foot above the floor and its height.
 */
export const TIMELINE = { y: 0.5, h: 2.1, part: [4.45, -2.4], rear: [X0 + 0.2, X1 - 0.2] } as const;
/** The kiosk: where its foot stands (lobby frame), and its screen. It faces the doorway. */
export const KIOSK = { x: HX - 0.6, z: 0.9, w: 0.92, h: 0.59, y: 0.92 } as const;
/** The bench in the middle, to sit and look at the wall (x, z, length, depth). */
export const BENCH = [HX + 1.9, -1.9, 2.4, 0.5] as const;

/** Outside: the landing in front of the doors, the steps down from it and the ramp to the north (a along the front, o out from it). */
export const LANDING = { a0: bayAt(4) - 3.35, a1: bayAt(6) + 2.35, o: 1.6 } as const;
export const STEPS = { n: 5, tread: 0.36 } as const;
export const RAMP = { a0: bayAt(1) - 1.0 } as const;

/** The counter: a curve round (x, z) in front of the rear wall, with a lower part to sit at. Degrees. */
export const COUNTER = { x: -1.9, z: -6.6, r0: 3.7, r1: 4.0, parts: [[35, 78, 1.08], [78, 102, 0.76], [102, 145, 1.08]] } as const;
/** The two columns (x, z) and their width. */
export const COLUMNS = { at: [[-6.3, -2.6], [7.1, -2.6]], w: 0.36 } as const;
/** Chairs (x, z, the way they face in degrees from x towards z: two at the table, one into the room), the round table and the palms (x, z, height). */
export const CHAIRS = [[4.9, 3.75, 332], [4.5, 2.65, 27], [-6.6, 3.95, 330]] as const;
/** Their seats above the floor. */
export const CHAIR_H = 0.47;
export const TABLE = [5.75, 3.3] as const;
export const PALMS = [[7.75, 4.2, 1.5], [-7.75, -4.2, 1.5], [2.25, -4.3, 1.3]] as const;
/** Historiken's palms (lobby frame): either side of the gable's sign, which hangs round z SIGN_Z. */
export const HPALMS = [[X1 - 0.35, -1.8, 1.4], [X1 - 0.35, 0.7, 1.2]] as const;
export const SIGN_Z = -0.55;

/** The building's frame without three.js (halls.ts is read as the client starts). */
export function frame(g: GenBuilding) {
    const { cx, cz, angle } = g.obb, c = Math.cos(angle), s = Math.sin(angle);
    const P = (u: number, v: number, y: number): [number, number, number] => [cx + u * c - v * s, g.base + y, cz + u * s + v * c];
    return {
        P,
        /** a point in the room */
        room: (x: number, z: number, y: number) => P(ROOM_U - z, x, ROOM.floor + y),
        /** a direction in the room, as a world vector */
        dir: (x: number, z: number): [number, number, number] => [-z * c - x * s, 0, -z * s + x * c],
    };
}
