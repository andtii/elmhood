// Pjätteryds kyrka's plan and heights, for its building.tsx. The plan is OSM's ring (w967789157) in the church's own frame, but
// for the tower, which goes on up behind the nave's gable and is as wide as the laser has it; the heights are metres above
// sea level as Lantmäteriet's laser has them (refs.md).

/** The church's frame: u east along the nave, v south across it. */
export const CHURCH = { x: -6493.71, z: -10423.93, angle: 0.072 };
/** The nave, the tower at its west end, the sacristy at its east end (m, in the frame). */
export const NAVE = { u0: -18.2, u1: 21.14, v0: -9.11, v1: 9.11 };
export const TOWER = { u0: -26.15, u1: -16.75, v0: -5.07, v1: 4.33 };
export const SACRISTY = { u0: 21.14, u1: 26.17, v0: -6.12, v1: 4.73 };
/** The nave's roof where it crosses the walls' line and at its ridge; the sacristy's, which is all hip. */
export const EAVE = 145.4, RIDGE = 151.45, SAC_EAVE = 143.7, SAC_RIDGE = 148.2;
/** The tower: its hood from the eaves up to the lantern, half widths and heights; the lantern and its roof; the cross' top. */
export const HOOD: [number, number][] = [[5.2, 158.55], [2, 161.2], [1.62, 162]];
export const LANTERN = 1.5, LANTERN_EAVE = 165.85, LANTERN_TOP = 167.4, TOP = 170.35;
