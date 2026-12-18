// OakValley bowling (made up: no such hall stands in Älmhult): its measures, in world metres, for the
// hall (halls.ts), the drawing (tile.tsx) and the lanes (games.json, whose numbers are written from
// these: a test-free hand copy, so change both). A box of 38 × 26 m on the flat grass west of the road
// up from Hallandsvägen, eight lanes running west, the way in on the east side facing the car park.

/** The floor's top (m above sea level): a little over the highest ground under it (162.7). */
export const FLOOR = 162.7;
/** Inside the outer walls. */
export const X0 = -1989, X1 = -1951, Z0 = -324, Z1 = -298;
export const WALL = 0.3, HEIGHT = 6, CEIL = 4.6;
/** The lanes: the foul line's x, each lane's length to the back of the pit, its width with gutters
 *  and capping, the first lane's middle (the northmost), and how many. */
export const FOUL_X = -1966, LANE_LEN = 19.6, LANE_W = 1.73, LANE_Z0 = -318.135, LANES = 8;
export const laneZ = (i: number) => LANE_Z0 + i * LANE_W;
/** The back of the pins: the masking wall; behind it the pinsetters' room. */
export const BACK_X = FOUL_X - LANE_LEN - 0.3;
/** The way in: the sliding doors' middle in the east wall. */
export const DOOR_Z = -311, DOOR_W = 2.4;
/** The ball rack: its front's middle on the floor, facing the door (east). */
export const RACK = { x: -1956.1, z: -314.2, yaw: Math.PI / 2 };
export const RACK_LEN = 3;
/** The counter (kassa), along the north wall in the front room. */
export const COUNTER = { x0: -1957, x1: -1952.2, z0: -322.6, z1: -321.6 };
