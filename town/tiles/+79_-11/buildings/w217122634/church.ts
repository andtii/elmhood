// Härlunda kyrka's plan and heights, for its building.tsx, as Lantmäteriet's laser has them (refs.md): the frame lies along the
// roof's ridge, heights are metres above sea level.

/** The church's frame: u east along the nave, v south across it. */
export const CHURCH = { x: 19791.07, z: 2527.3, angle: 0.194 };
/** The nave, and the tower that stands into its western end (m, in the frame). */
export const NAVE = { u0: -12.6, u1: 13.1, v0: -5.1, v1: 5.1 };
export const TOWER = { u0: -13.2, u1: -8.7, v0: -2.25, v1: 2.25 };
/** The vestry on the northern side, its chimney, and the small porch on the southern: where along the nave, how wide and how far out. */
export const VESTRY = { u: 10.2, half: 2.3, out: 4.6 }, CHIMNEY = { u: 8.3, v: -6.4, top: 181 }, PORCH = { u: 10.2, r: 1.75 };
/** The nave's roof where it crosses the walls' line and at its ridge; how far in from the eastern wall the ridge begins; the vestry's and the porch's roofs. */
export const EAVE = 178.1, RIDGE = 182.85, HIP = 4.4, VESTRY_EAVE = 176, VESTRY_RIDGE = 178.1, PORCH_EAVE = 175.95, PORCH_RIDGE = 177.3;
/** The tower's eaves, where its lantern stands, the lantern's eaves and top, the cross' top. */
export const TOWER_EAVE = 185.35, LANTERN = 186.4, LANTERN_EAVE = 189, LANTERN_TOP = 190, TOP = 191.9;
