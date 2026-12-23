// Hallaryds kyrka's plan and heights, for its building.tsx. The plan is OSM's ring (w361199972) in the church's own frame; the
// heights are metres above sea level as Lantmäteriet's laser has them (refs.md).

/** The church's frame: u east along the nave, v south across it. */
export const CHURCH = { x: -15539.16, z: 6974.94, angle: 0.09 };
/** The nave, and the tower at its west end (m, in the frame); the sacristy is half round, about (u, v) at the nave's east end. */
export const NAVE = { u0: -17.2, u1: 18.25, v0: -9.95, v1: 9.95 };
export const TOWER = { u0: -25.2, u1: -16.4, v0: -4.68, v1: 4.2 };
export const SACRISTY = { u: 18.25, v: 0, r: 6.3 };
/** The nave's roof where it crosses the walls' line and at its ridge; the sacristy's. */
export const EAVE = 110.5, RIDGE = 116.4, SAC_EAVE = 110.1, SAC_RIDGE = 113.3;
/** The tower: its hood from the eaves up to the lantern, half widths and heights; the lantern, its roof, the ball and the cross' top. */
export const HOOD: [number, number][] = [[4.9, 123], [3.5, 124.3], [2.5, 125.7]];
export const LANTERN = 2, LANTERN_EAVE = 131, LANTERN_TOP = 132.7, BALL = 134.2, TOP = 136;
