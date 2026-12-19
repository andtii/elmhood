// Where the mushroom stall stands on Stortorget, and who keeps it. Plain data (stall.test.ts checks
// it stands clear of the square's houses, lamps, trees, benches and the event stage).
/** The counter's middle, on the north side of the footway across the square; it faces south, to the
 *  footway (yaw π faces +z). */
export const STALL = { x: 127.5, z: -54.2, yaw: Math.PI, w: 2.4, d: 0.9 };
/** The seller, behind the counter, facing the same way. */
export const SELLER = { x: 127.5, z: -55.05, name: 'Ulla', role: 'Köper svamp på torget', seed: 'svamp-ulla', jacket: '#6FA36B' };
/** Where a player trades: in front of the counter, within REACH m. */
export const FRONT = { x: 127.5, z: -52.7 };
export const REACH = 3.2;
