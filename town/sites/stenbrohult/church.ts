// Stenbrohults kyrka's plan and heights, shared by its site.ts, building.ts and landmark.ts. Plain data and
// small helpers only: site.ts is read by the light worker.

/** The church's own frame: u east along the nave, v south across it (OSM's ring, w377042912). */
export const CHURCH = { x: 2845.9, z: -7331.1, angle: Math.atan2(0.53, 30.97) };
/** The pad's level and the church's base (m above sea level): the land's mean round the church, written down. */
export const BASE = 142.97;
/** The nave, the low part at its west end, the tower at its east end, in the frame (m). */
export const NAVE = { u0: -15.55, u1: 15.5, v0: -9.3, v1: 9.3 };
export const WEST = { u0: -20.6, u1: -15.55, v0: -4.1, v1: 2.7 };
export const TOWER = { u0: 15.45, u1: 24.25, v0: -3.0, v1: 4.6 };
/** Heights above the base (estimates from the photo, refs.md). */
export const EAVE = 6, RISE = 7, WEST_EAVE = 4.2, WEST_RISE = 2.6, TOWER_TOP = 12.5;

/** The pad's ring (world): the church's outline with 3 m round it. */
const c = Math.cos(CHURCH.angle), s = Math.sin(CHURCH.angle);
const W = (u: number, v: number): [number, number] => [Math.round((CHURCH.x + u * c - v * s) * 100) / 100, Math.round((CHURCH.z + u * s + v * c) * 100) / 100];
export const RING: [number, number][] = [W(WEST.u0 - 3, NAVE.v0 - 3), W(TOWER.u1 + 3, NAVE.v0 - 3), W(TOWER.u1 + 3, NAVE.v1 + 3), W(WEST.u0 - 3, NAVE.v1 + 3)];
