// Göteryds kyrka's plan and heights, for its building.tsx, as Lantmäteriet's laser has them (refs.md): the frame lies along the
// roof's ridge, heights are metres above sea level.

/** The church's frame: u towards the tower (south and a little west), v towards the west. */
export const CHURCH = { x: -15419, z: -2473.02, angle: 1.889 };
/** The nave, the tower at its southern end (m, in the frame); the choir is about (u, 0) at the northern one. */
export const NAVE = { u0: -22.3, u1: 20.3, v0: -9.95, v1: 9.95 };
export const TOWER = { u0: 18.7, u1: 27.2, v0: -4.25, v1: 4.25 };
export const CHOIR = { u: -22.3, r: 4.5 };
/** The nave's roof where it crosses the walls' line and at its ridge; the choir's; the side doors' gables. */
export const EAVE = 139.75, RIDGE = 146.65, CHOIR_EAVE = 140.5, CHOIR_RIDGE = 143.3, PORCH = { u: -0.9, eave: 140.1, ridge: 143 };
/** The tower: its band of sheet, the corners where its four gables begin, their tips; the lantern's foot, its cornice; the spire's tip, the cross' top. */
export const BAND = 147.6, CORNER = 155.3, TIP = 159.5, LANTERN = 160.3, CORNICE = 164.2, SPIRE = 172.9, TOP = 176;
