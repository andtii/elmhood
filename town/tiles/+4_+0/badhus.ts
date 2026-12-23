// Haganäsbadet's room: the pool, and what stands round it. Measures in the school's frame (school.ts: u east, v south,
// heights over BASE). The outside is the school's building.tsx; the pool itself is drawn, solid and swum in by the client
// (apps/client/src/swim/pool.ts), and the room's looks are badhus-inside.ts, fetched with the building: this file is in the
// game from the start (halls.ts), so it holds measures only. Nobody has seen the inside: all of it is a guess (refs.md).
import type { SolidBox } from '@elmhood/town-kit';
import type { Pool } from '../../../apps/client/src/swim/pool.ts';
import { BASE, schoolFrame } from './school.ts';

/** The room inside its walls, the floor and the ceiling over BASE (the ground outside the door is 1.04 over it). */
export const U0 = -24.6, U1 = 6, V0 = 35.8, V1 = 68.8, FLOOR = 1.2, CEIL = 6.5;
/** The outer walls (the outline's edges 13 to 15), and the wall to the rest of the school. */
export const OU0 = -25, OU1 = 6.4, OV0 = 35.5, OV1 = 69.2;
/** The door in the east wall: its middle along v, its width and height; the step out of it. */
export const DOOR_V = 56.3, DOOR_W = 1.8, DOOR_H = 2.15, OUT = 0.35;

export const f = schoolFrame();
export const at = (u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
export const floorY = BASE + FLOOR, ceilingY = BASE + CEIL;

/** The pool's middle in the frame and its size: five lanes of 25 m, the deep end to the north. */
const PU = -10.25, PV = 53.8, LEN = 25, WID = 12.5;
export function pool(): Pool {
    const [x, z] = at(PU, PV), [nx, nz] = at(PU, PV - 1);   // (towards the deep end: -v)
    return { x, z, yaw: Math.atan2(-(nx - x), -(nz - z)), len: LEN, wid: WID, y: floorY, depth: [1.3, 3.4], lanes: 5, boards: [WID / 2 - 1.25] };
}
/** The spot outside the steps, facing the door. */
export function before(): { x: number; z: number; yaw: number } {
    const [x, z] = at(OU1 + OUT + 2, DOOR_V), [wx, wz] = at(OU1, DOOR_V);
    return { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +Math.atan2(-(wx - x), -(wz - z)).toFixed(3) };
}
/** The way out of the door in the world, and its middle. */
export const doorway = () => { const [x, z] = at(OU1, DOOR_V), [ox, oz] = at(OU1 + 1, DOOR_V); return { door: [x, z] as const, out: [ox - x, oz - z] as const }; };

export const D0 = DOOR_V - DOOR_W / 2, D1 = DOOR_V + DOOR_W / 2, P0 = PU - WID / 2, P1 = PU + WID / 2, Q0 = PV - LEN / 2, Q1 = PV + LEN / 2;
/** The east wall with the door's gap in it: [v0, v1, y0, y1]. */
export const EAST_WALL = [[OV0, D0, FLOOR, CEIL], [D1, OV1, FLOOR, CEIL], [D0, D1, FLOOR + DOOR_H + 0.05, CEIL]] as const;
/** The floor round the pool: [u0, u1, v0, v1]. */
export const ROUND = [[U0, P0, V0, V1], [P1, U1, V0, V1], [P0, P1, V0, Q0], [P0, P1, Q1, V1]] as const;

/** What stands on the floor, solid: benches along the east wall and at the shallow end. */
export const BENCHES: SolidBox[] = [[5.3, 5.8, 41, 47, FLOOR, FLOOR + 0.45], [5.3, 5.8, 60, 66, FLOOR, FLOOR + 0.45], [-15, -5, 68, 68.5, FLOOR, FLOOR + 0.45]];
/** The lifeguard's high chair by the pool's long side, and the rack with kickboards against the wall opposite the door. */
export const CHAIR = { u: P1 + 1.3, v: PV + 1 }, RACK = { u: U0 + 0.35, v: 53.5 };

/** What is solid of the room's shell (the school's frame, over BASE), the door open and the pool's hole in the floor. `top` the roof. */
export function badShell(top: number): SolidBox[] {
    return [
        ...ROUND.map(([u0, u1, v0, v1]): SolidBox => [u0, u1, v0, v1, FLOOR - 0.4, FLOOR]), [OU0, OU1, OV0, OV1, CEIL, top],
        [OU0, U0, OV0, OV1, -2, CEIL], [OU0, OU1, OV0, V0, -2, CEIL], [OU0, OU1, V1, OV1, -2, CEIL], [U1, OU1, OV0, OV1, -2, FLOOR],
        ...EAST_WALL.map(([v0, v1, y0, y1]): SolidBox => [U1, OU1, v0, v1, y0, y1]), ...BENCHES,
        [CHAIR.u - 0.4, CHAIR.u + 0.4, CHAIR.v - 0.4, CHAIR.v + 0.4, FLOOR, FLOOR + 1.7], [RACK.u - 0.3, RACK.u + 0.3, RACK.v - 1, RACK.v + 1, FLOOR, FLOOR + 1.3],
    ];
}
/** The step before the door, as a box in the frame. */
export const doorSteps = (): SolidBox[] => [[OU1, OU1 + OUT, D0 - 0.3, D1 + 0.3, 0, FLOOR - 0.01]];
