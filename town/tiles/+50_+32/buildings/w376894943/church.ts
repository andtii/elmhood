// Virestads kyrka's plan and heights, for its building.tsx. The plan is OSM's ring (w376894943) in the church's own frame,
// but for the tower, which goes on up behind the nave's gable and is as wide as the laser has it; the heights are metres above sea level as Lantmäteriet's laser has them (refs.md).

/** The church's frame: u east along the nave, v south across it. */
export const CHURCH = { x: 12588.82, z: -8133.92, angle: -0.05771 };
/** The nave, the tower at its west end, the sacristy at its east end (m, in the frame). */
export const NAVE = { u0: -18.59, u1: 18.86, v0: -9.56, v1: 9.55 };
export const TOWER = { u0: -25.51, u1: -17.21, v0: -3.87, v1: 4.43 };
export const SACRISTY = { u0: 18.86, u1: 25.52, v0: -4.14, v1: 4.71 };
/** The nave's roof where it crosses the walls' line and at its ridge, and how far from the chancel wall the ridge ends; the sacristy's. */
export const EAVE = 158.9, RIDGE = 165.05, HIP = 8, SAC_EAVE = 155.4, SAC_RIDGE = 158.4;
/** The tower: its eaves; its hood from there up to the platform, half widths and heights; the clocks' middle; the lantern's roof; the cross' top. */
export const TOWER_EAVE = 171.6, HOOD: [number, number][] = [[5.25, 171.45], [4.4, 172.05], [3.55, 172.85], [2.95, 173.7], [2.4, 174.6], [2, 175.25]];
export const CLOCK = 173.25, RAIL = 176.1, LANTERN_EAVE = 177.6, LANTERN_TOP = 179.1, TOP = 180.7;
