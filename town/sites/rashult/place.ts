// Linnés Råshult's plan and heights, shared by its site.ts and building.ts. Plain data and small helpers
// only: site.ts is read by the light worker.

/** The cottage's own frame: u along its length (north-north-east), v across it, +v its front (the yard, east) (OSM w397110423). */
export const COTTAGE = { x: 3936.5, z: -7445.5, angle: -1.198 };
/** Its half length and half width (m), the walls' height and the turf roof's rise (estimates: refs.md). */
export const HALF_L = 7.85, HALF_W = 4.13, WALL = 3.0, RISE = 2.1;
/** The monument (1866), behind the cottage towards the railway, its front to the railway (place gissad: refs.md). */
export const MONUMENT = { x: 3915.3, z: -7458.7 };

const c = Math.cos(COTTAGE.angle), s = Math.sin(COTTAGE.angle);
/** A point of the cottage's frame (u, v) in the world (x, z). */
export const W = (u: number, v: number): [number, number] => [Math.round((COTTAGE.x + u * c - v * s) * 100) / 100, Math.round((COTTAGE.z + u * s + v * c) * 100) / 100];
/** The heritage house (Norregården's old house, OSM w397110436): its middle in the cottage's frame, its half length and
 *  half width (m), turned as the cottage; walls and roof rise (estimates: refs.md). */
export const HOUSE = { u: 20.8, v: 1.4, hl: 5.3, hw: 3.95, wall: 3.8, rise: 3.4 };
/** The yard in front of the cottage, paved here and there, with the well in it; the rail fence along the farm's side to the
 *  railway (both gissad: refs.md), in the cottage's frame. */
export const YARD = { u0: -7, u1: 9, v0: 5.5, v1: 13.5 }, WELL = { u: 1.5, v: 9.5 };
export const FENCE: [number, number][] = [[8, -8], [29, -8], [29, 4]];

/** The cottage's pad: its outline with 2 m round it; the monument's: 5 m square; the heritage house's: its outline. */
export const COTTAGE_RING: [number, number][] = [W(-HALF_L - 2, -HALF_W - 2), W(HALF_L + 2, -HALF_W - 2), W(HALF_L + 2, HALF_W + 2), W(-HALF_L - 2, HALF_W + 2)];
export const HOUSE_RING: [number, number][] = [W(HOUSE.u - HOUSE.hl, HOUSE.v - HOUSE.hw), W(HOUSE.u + HOUSE.hl, HOUSE.v - HOUSE.hw), W(HOUSE.u + HOUSE.hl, HOUSE.v + HOUSE.hw), W(HOUSE.u - HOUSE.hl, HOUSE.v + HOUSE.hw)];
export const MONUMENT_RING: [number, number][] = [[MONUMENT.x - 2.5, MONUMENT.z - 2.5], [MONUMENT.x + 2.5, MONUMENT.z - 2.5], [MONUMENT.x + 2.5, MONUMENT.z + 2.5], [MONUMENT.x - 2.5, MONUMENT.z + 2.5]];
