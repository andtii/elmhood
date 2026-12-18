// Haganäs sporthall's room, where the basket court is (games.json, the board haganas-basket): its
// west part, from the north steel door (wall 20 of the school's outline) in. Measures in the school's
// frame (school.ts: u east, v south, heights over BASE); the east part beyond U1 stays solid. Shared by
// the building's collider and drawing and by halls.ts.
import { Color } from 'three';
import { frameBox, type LocalFrame, type MeshBuilder, type SolidBox } from '@elmhood/town-kit';
import { BASE, schoolFrame } from './school.ts';

/** The room inside its walls, the floor and the ceiling over BASE (the ground by the door is 1.15 over it). */
export const U0 = -116, U1 = -72.9, V0 = 43, V1 = 72.6, FLOOR = 1.25, CEIL = 10.5;
/** The outer walls: the outline's edges (u -116.27 and -72.63 by the door's wall, v 42.7 and 72.87). */
export const OU0 = -116.3, OU1 = -72.6, OV0 = 42.7, OV1 = 72.9;
/** The north door's middle along u, its width and height (the steel door that was drawn shut there). */
export const DOOR_U = -101.75, DOOR_W = 1.8, DOOR_H = 2.15;

const f = schoolFrame();
/** A point of the room in the world (x, z). */
export const at = (u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
export const floorY = BASE + FLOOR, ceilingY = BASE + CEIL;

/** The spot on the path before the door, facing it: out of the wall is -v. */
export function before(): { x: number; z: number; yaw: number } {
    const [x, z] = at(DOOR_U, OV0 - 2.5);
    // facing +v: (-sin yaw, -cos yaw) along the frame's v
    const [dx, dz] = [-f.s, f.c];
    return { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +Math.atan2(-dx, -dz).toFixed(3) };
}

const D0 = DOOR_U - DOOR_W / 2, D1 = DOOR_U + DOOR_W / 2;
/** The walls along the north side with the door's gap in them, from v0 to v1, up to `top`: [u0, u1, y0, y1]. */
const north = (top: number) => [[OU0, D0, FLOOR, top], [D1, OU1, FLOOR, top], [D0, D1, FLOOR + DOOR_H + 0.05, top]] as const;

/** What is solid of the room's shell (the school's frame, over BASE): floor, roof and walls, the door open. `top` the roof. */
export function hallShell(top: number): SolidBox[] {
    return [
        [OU0, OU1, OV0, OV1, -4, FLOOR], [OU0, OU1, OV0, OV1, CEIL, top],
        [OU0, U0, OV0, OV1, FLOOR, CEIL], [U1, OU1, OV0, OV1, FLOOR, CEIL], [OU0, OU1, V1, OV1, FLOOR, CEIL],
        ...north(CEIL).map(([u0, u1, y0, y1]): SolidBox => [u0, u1, OV0, V0, y0, y1]),
    ];
}

const BOARDS = new Color('#d6b07a'), PAD = new Color('#3d6f9e'), PALE = new Color('#ecebe6'), CEILING = new Color('#8f969b'), LAMP = new Color('#fbfaf2'), BARS = new Color('#c99a5e'), JAMB = new Color('#5b6166');
/** The room as seen from inside: a light floor (the court's own lines lie on it, basket/model.ts),
 *  padded blue walls up to 2.4 m and pale above, the grey ceiling with rows of lamps, wall bars on the
 *  south wall and the door's reveal. Thin boxes just inside the shell: only their room side shows. */
export function hallInside(m: MeshBuilder, f: LocalFrame, _top: number) {
    const T = 0.04, PADY = FLOOR + 2.4;
    frameBox(m, f, U0, U1, V0, V1, FLOOR - 0.05, FLOOR, BOARDS, { under: false });
    frameBox(m, f, U0, U1, V0, V1, CEIL, CEIL + 0.05, CEILING, { top: false });
    const lining = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => {
        if (y0 < PADY) frameBox(m, f, u0, u1, v0, v1, y0, Math.min(PADY, y1), PAD);
        if (y1 > PADY) frameBox(m, f, u0, u1, v0, v1, Math.max(PADY, y0), y1, PALE);
    };
    lining(U0, U0 + T, V0, V1, FLOOR, CEIL); lining(U1 - T, U1, V0, V1, FLOOR, CEIL); lining(U0, U1, V1 - T, V1, FLOOR, CEIL);
    for (const [u0, u1, y0, y1] of north(CEIL)) lining(Math.max(U0, u0), Math.min(U1, u1), V0, V0 + T, y0, y1);
    // the door's reveal through the wall
    frameBox(m, f, D0 - 0.05, D0, OV0, V0 + T, FLOOR, FLOOR + DOOR_H + 0.05, JAMB); frameBox(m, f, D1, D1 + 0.05, OV0, V0 + T, FLOOR, FLOOR + DOOR_H + 0.05, JAMB);
    frameBox(m, f, D0, D1, OV0, V0 + T, FLOOR + DOOR_H, FLOOR + DOOR_H + 0.05, JAMB);
    // rows of lamps across the hall
    for (let u = U0 + 4; u < U1 - 2; u += 6) for (let v = V0 + 4; v < V1 - 2; v += 7) frameBox(m, f, u - 1.6, u + 1.6, v - 0.2, v + 0.2, CEIL - 0.12, CEIL, LAMP, { top: false });
    // wall bars along the south wall
    for (let u = -112; u < -76; u += 4.5) {
        for (const du of [0, 0.9]) frameBox(m, f, u + du - 0.04, u + du + 0.04, V1 - T - 0.12, V1 - T, FLOOR, FLOOR + 2.6, BARS);
        for (let y = FLOOR + 0.25; y < FLOOR + 2.6; y += 0.25) frameBox(m, f, u, u + 0.9, V1 - T - 0.1, V1 - T - 0.06, y - 0.02, y + 0.02, BARS);
    }
}
