// Virestads kyrka's plan and heights, for its building.tsx. The plan is OSM's ring (w376894943) in the church's
// own frame; every height is guessed (refs.md).

/** The church's frame: u east along the nave, v south across it. */
export const CHURCH = { x: 12588.82, z: -8133.92, angle: -0.05771 };
/** The nave, the tower at its west end, the sacristy at its east end (m, in the frame). */
export const NAVE = { u0: -18.59, u1: 18.86, v0: -9.56, v1: 9.55 };
export const TOWER = { u0: -25.51, u1: -18.59, v0: -4.14, v1: 4.71 };
export const SACRISTY = { u0: 18.86, u1: 25.52, v0: -4.14, v1: 4.71 };
/** Heights above the base (guessed): the nave's eaves and its roof's rise, the sacristy's, the tower's body. */
export const EAVE = 8, RISE = 6, SAC_EAVE = 4.4, SAC_RISE = 2.6, TOWER_TOP = 18;
/** The tower's top (guessed): the clock's drum, inset from the walls inside the balustrade; the hood over it;
 *  the lantern's half width, its foot and its top. */
export const DRUM = { inset: 0.7, top: TOWER_TOP + 2.4 }, HOOD = DRUM.top + 3.6, LANTERN = { half: 0.9, top: HOOD + 2.2 };

export type Box = { u0: number; u1: number; v0: number; v1: number };
