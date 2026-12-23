// Historiken as drawn: the room south of the lobby, behind the front's bays 8 to 10 and the south
// gable, through glass doors near the lobby's rear wall. The same grey floor, white walls and
// panelled ceiling as the lobby; the name on the gable between its windows, a bench to look at the
// wall from, two palms. The timeline wall and the kiosk are the client's (apps/client/src/hall/,
// History.tsx), from the screens halls.ts gives it.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, roomWall, wallMaker, type RoomHole } from '@elmhood/town-kit';
import { BENCH, GABLE, HDOOR, HPALMS, HW, HX, KIOSK, ROOM, ROOM_U, SIGN_Z, VN, WALL, WINDOW, bayAt } from './hall.ts';
import { LOOK, Room, standAt } from './room.ts';

const C = { frame: new Color('#f4f4f2'), oak: new Color('#a87a4c'), steel: new Color('#9aa0a8'), rail: new Color('#c9a24a') };

/** Historiken's frame: its middle on the floor's level, x along the front (south), z towards the square. */
export const historikenFrame = (f: LocalFrame) => f.sub(ROOM_U, HX, Math.PI / 2);
/** Its lamps (x, z in its frame). */
const HLAMPS = [[-2.6, -2.5], [-2.6, 2.3], [1.7, -2.5], [1.7, 2.3], [-0.4, 0]] as const;

export function* buildHistoriken(f: LocalFrame) {
    const { hd, floor: y0, height } = ROOM, y1 = y0 + height, y = (h: number) => y0 + h, x0 = -HW, x1 = HW, [bx, bz, bl, bd] = BENCH;
    const room = new Room(historikenFrame(f), HW, HLAMPS, [...HPALMS.map(([x, z]) => standAt(x - HX, z, 0.3)), standAt(bx - HX, bz, bl, bd), standAt(KIOSK.x + 0.13 - HX, KIOSK.z, 0.46, KIOSK.w * 0.72)]);
    const { r, m } = room, box = (xa: number, xb: number, za: number, zb: number, ya: number, yb: number, col: Color) => frameBox(m, r, xa, xb, za, zb, y(ya), y(yb), col);
    room.shell();
    yield;

    // ---- walls -------------------------------------------------------------------------------
    roomWall(m, r, [x0, -hd], [x1, -hd], [0, 1], y0, y1, LOOK);
    // the doorway to the lobby (lobby.ts draws the way through)
    const dz0 = HDOOR.z - HDOOR.w / 2, dz1 = HDOOR.z + HDOOR.w / 2;
    roomWall(m, r, [x0, -hd], [x0, hd], [1, 0], y0, y1, LOOK, [{ a0: dz0 + hd, a1: dz1 + hd, y0, y1: y(HDOOR.h) }], 0.01);
    // the front's windows (bays 8 to 10), as the lobby's, and the gable's, which building.tsx draws from outside, 0.16 into the wall
    const lights: RoomHole[] = [8, 9, 10].map((b) => {
        const x = bayAt(b) + VN - HX, h = { a0: x - WINDOW.w / 2 - x0, a1: x + WINDOW.w / 2 - x0, y0: y(WINDOW.y), y1: y(WINDOW.y + WINDOW.h) };
        room.window(r.sub(x, hd, 0), WINDOW.w, h, WALL / 2, C.frame, [-WINDOW.w / 6, WINDOW.w / 6], h.y0 + 0.72 * WINDOW.h);
        room.heater(x);
        return h;
    });
    roomWall(m, r, [x0, hd], [x1, hd], [0, -1], y0, y1, LOOK, lights, WALL / 2);
    const gables: RoomHole[] = GABLE.z.map((z) => {
        const h = { a0: z - GABLE.w / 2 + hd, a1: z + GABLE.w / 2 + hd, y0: y(GABLE.y), y1: y(GABLE.y + GABLE.h) };
        room.window(r.sub(x1, z, -Math.PI / 2), GABLE.w, h, 0.18, C.frame);
        return h;
    });
    roomWall(m, r, [x1, -hd], [x1, hd], [-1, 0], y0, y1, LOOK, gables, 0.18);
    yield;

    // ---- a rail along the timeline wall's foot, the bench, palms ---------------------------------
    box(x0 + 0.15, x1 - 0.15, -hd, -hd + 0.06, 0.38, 0.42, C.rail);
    box(x0, x0 + 0.06, dz1 + 0.2, hd - 0.2, 0.38, 0.42, C.rail);
    {
        const x = bx - HX;
        box(x - bl / 2, x + bl / 2, bz - bd / 2, bz + bd / 2, 0.42, 0.46, C.oak);
        for (const s of [-1, 1]) box(x + s * (bl / 2 - 0.2) - 0.03, x + s * (bl / 2 - 0.2) + 0.03, bz - bd / 2 + 0.04, bz + bd / 2 - 0.04, 0, 0.42, C.steel);
    }
    for (const [px, z, h] of HPALMS) room.palm(px - HX, z, h, 16, 0.36);

    // ---- words -------------------------------------------------------------------------------
    const gable = wallMaker(new MeshBuilder(), r).wall(x1, -hd, -1, 0, hd * 2);   // (only where the words are)
    const signs = new SignSheet(), round = 'Fredoka, Nunito, system-ui, sans-serif';
    signs.on(gable, SIGN_Z + hd, y(1.85), 2.6, 0.46, 0.01, { text: 'Historiken', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(gable, SIGN_Z + hd, y(1.52), 2.6, 0.26, 0.01, { text: 'Allt som har byggts i Elmhood', fg: '#5a5d66', font: round, weight: '500' });
    signs.on(gable, SIGN_Z + hd, y(1.18), 2.6, 0.22, 0.01, { text: 'Följ tidslinjen längs väggarna', fg: '#8a6a2a', font: round, weight: '500' });

    return yield* room.finish('Historiken', signs);
}

/** What is solid in it, in the lobby's frame (building.tsx's collider): the bench, the palms, the kiosk's foot. */
export function historikenSolids(box: (xa: number, xb: number, za: number, zb: number, h: number) => void) {
    const [bx, bz, bl, bd] = BENCH;
    box(bx - bl / 2, bx + bl / 2, bz - bd / 2, bz + bd / 2, 0.46);
    for (const [x, z] of HPALMS) box(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 1.4);
    box(KIOSK.x - 0.1, KIOSK.x + 0.36, KIOSK.z - KIOSK.w * 0.36 - 0.02, KIOSK.z + KIOSK.w * 0.36 + 0.02, KIOSK.y + 0.1);
}

