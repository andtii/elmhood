// Haganäs sporthall's room, where the basket court is (games.json, the board haganas-basket): its
// west part, from the north steel door (wall 20 of the school's outline) in. Measures in the school's
// frame (school.ts: u east, v south, heights over BASE); the east part beyond U1 stays solid. Shared by
// the building's collider, what is seen inside (sporthall-inside.ts, fetched with the tile) and halls.ts.
import type { SolidBox } from '@elmhood/town-kit';
import { BASE, schoolFrame } from './school.ts';

/** The room inside its walls, the floor and the ceiling over BASE (the ground by the door is 1.15 over it). */
export const U0 = -116, U1 = -72.9, V0 = 43, V1 = 72.6, FLOOR = 1.25, CEIL = 10.5;
/** The outer walls: the outline's edges (u -116.27 and -72.63 by the door's wall, v 42.7 and 72.87). */
export const OU0 = -116.3, OU1 = -72.6, OV0 = 42.7, OV1 = 72.9;
/** The north door's middle along u, its width and height (the steel door that was drawn shut there). */
export const DOOR_U = -101.75, DOOR_W = 1.8, DOOR_H = 2.15;

export const f = schoolFrame();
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

/** The doorway's sides (u). */
export const D0 = DOOR_U - DOOR_W / 2, D1 = DOOR_U + DOOR_W / 2;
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

/** Its door in the world, and the way out of it. */
export const doorway = () => { const [x, z] = at(DOOR_U, OV0), [ox, oz] = at(DOOR_U, OV0 - 1); return { door: [x, z] as const, out: [ox - x, oz - z] as const }; };
