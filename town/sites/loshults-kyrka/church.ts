// Loshults kyrka's plan and heights, shared by its site.ts and building.ts. Plain data and small helpers
// only: site.ts is read by the light worker.

/** The church's own frame: u east along the nave, v south across it (OSM's ring, w1091653494). */
export const CHURCH = { x: -1438.15, z: 5404.4, angle: -0.0583 };
/** The nave, the cross arms at its east end (OSM's ring), the tower at its west end (not in OSM: gissad), in the frame (m). */
export const NAVE = { u0: -11.4, u1: 11.4, v0: -8.67, v1: 8.67 };
export const ARMS = { u0: 11.4, u1: 22.1, v0: -12.75, v1: 12.75 };
export const TOWER = { u0: -19.4, u1: -11.4, v0: -4, v1: 4 };
/** Heights above the base (estimates from the photos, refs.md): the walls, the roofs' rise, the tower's body. */
export const EAVE = 7.5, RISE = 5, TOWER_TOP = 17;

const c = Math.cos(CHURCH.angle), s = Math.sin(CHURCH.angle);
/** A point of the frame (u, v) in the world (x, z). */
export const W = (u: number, v: number): [number, number] => [Math.round((CHURCH.x + u * c - v * s) * 100) / 100, Math.round((CHURCH.z + u * s + v * c) * 100) / 100];

/** The pad's ring (world): the church's outline with 2 m round it, its south-east corner cut off: a road passes
 *  7 m from the cross arm's corner there (that corner stands on the land, its plinth down to it). */
export const RING: [number, number][] = [W(TOWER.u0 - 2, ARMS.v0 - 2), W(ARMS.u1 + 2, ARMS.v0 - 2), W(ARMS.u1 + 2, 6), W(16, ARMS.v1 + 2), W(TOWER.u0 - 2, ARMS.v1 + 2)];

/** The churchyard inside its stone wall, in the frame (m): clear of the roads to the west (7 m) and the south-east (9 m).
 *  Its place and size are gissad: refs.md. The gate is in the west side, at v GATE ± 1.8. */
export const YARD: [number, number][] = [[-32, -26], [26, -26], [26, 10], [14, 24], [-32, 24]];
export const GATE = 0;
/** The yard's ring (world), kept clear of the cell's trees. */
export const YARD_RING: [number, number][] = YARD.map(([u, v]) => W(u, v));
