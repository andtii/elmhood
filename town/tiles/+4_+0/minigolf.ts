// Bangolfen i Haganässkolans källare: 18 hål i tre rader under planen väster om skolan, och
// dörren ner dit i västra flygelns källarvägg, mot stenplanen (H534+33). Banans hål och spelet är
// kärnans (apps/client/src/minigolf/); här står bara var allt ligger.
import type { GenTile } from '@elmhood/town-kit';
import type { Course, HolePlace } from '../../../apps/client/src/minigolf/course.ts';
import { schoolFrame } from './school.ts';

const FLOOR = 137.7, CEILING = 140.8, GROUND = 142.95;
// the door in the west wing's cellar wall (u = −89.5), where the rail in front of it has its gap
const DOOR_V = -26.3;
// the room in the school's frame (u east, v south): under the plaza and the car park, clear of the school's foundations
const U0 = -127.5, U1 = -97, V0 = -54, V1 = -16;
const COLS = [-99.5, -104.5, -109.5, -114.5, -119.5, -124.5];
const ROWS = [-24, -34, -44];   // where each row's tees are; the holes run north (−v) 7.6 m

/** The yaw (forward = (−sin, −cos)) of a world direction. */
const yawOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export function course(_tile: GenTile): Course {
    const f = schoolFrame(), A = f.angle;
    const at = (u: number, v: number, y: number) => { const [x, , z] = f.P(u, v, 0); return { x, z, y }; };
    const north = f.N(0, -1, 0), west = f.N(-1, 0, 0);
    const holes: HolePlace[] = [];
    ROWS.forEach((v, r) => {
        const cols = r % 2 ? [...COLS].reverse() : COLS;
        cols.forEach((u, c) => { const p = at(u, v, FLOOR); holes.push({ n: r * 6 + c + 1, x: p.x, z: p.z, y: FLOOR, yaw: yawOf(north[0], north[2]) }); });
    });
    // `outside` is clear of the walk over the door, so that the entrance's sign stands free of it
    const door = at(-89.5, DOOR_V, GROUND), outside = at(-92.1, DOOR_V, GROUND), back = at(-94, DOOR_V, GROUND), below = at(-100.2, -21.5, FLOOR), stair = at(-97.5, -20.5, FLOOR);
    return {
        id: 'haganas',
        name: 'Bangolfen i Haganäs',
        room: { cx: f.cx, cz: f.cz, angle: A, u0: U0, u1: U1, v0: V0, v1: V1, floorY: FLOOR, ceilingY: CEILING },
        entrance: { x: door.x, z: door.z, y: GROUND, yaw: yawOf(west[0], west[2]) },
        passages: [
            { x: outside.x, y: GROUND, z: outside.z, text: 'Gå ner till bangolfen', to: { ...below, yaw: yawOf(north[0], north[2]) } },
            { x: stair.x, y: FLOOR, z: stair.z, text: 'Gå upp', to: { ...back, yaw: yawOf(west[0], west[2]) } },
        ],
        start: at(-100.5, -19, FLOOR),
        holes,
    };
}
