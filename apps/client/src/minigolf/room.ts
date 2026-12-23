// The course's room (a basement: floor, walls, ceiling with light panels, the counter, the stair
// door) and the little stair house over the way down. `m` is drawn, `solid` collides.
import { Color, type BufferGeometry } from 'three';
import { bakeLamps, bar, frameBox, LocalFrame, MeshBuilder, roomTiles, roomWall, shadeCorners, sheet, type RoomBox, type RoomLamp } from '@elmhood/town-kit';
import type { Course } from './course.ts';
import { board, type Labels } from './labels.ts';

const c = (s: string) => new Color(s);
const CARPET = c('#2c5a4a'), CARPET2 = c('#28523f'), WALL = c('#efe8da'), SKIRT = c('#3a3f47'), STRIPE_B = c('#2f6fb0'), STRIPE_Y = c('#f2c14e'), STRIPE_R = c('#e0503a');
const CEIL = c('#e6e4df'), PANEL = c('#fffbe8'), DOOR = c('#5d6a75'), FRAME = c('#c9ccd0'), COUNTER = c('#b5763f'), TOP = c('#f4efe4'), RED = c('#c8352c');
const HOUSING = c('#b9bcc0');
/** The rows of light panels (v), each lamp's as Minigolf.tsx puts them on the lanes; the counter by the way in (u0, u1, v0, v1). */
export const ROWS = [-20, -28, -38, -48];
const COUNTER_AT = [-103, -100.6, -16.95, -16.35] as const;
const CABIN_TRIM = c('#2e3a5c'), CONCRETE = c('#9c9a95');

/** The room under the ground, in the light of its own lamps, worked out once per vertex (an unlit material): the sky has no part in it. The
 *  meshes to draw: what the lamps light, and the lamps. */
export function buildRoom(solid: MeshBuilder, course: Course, labels: Labels): { lit: BufferGeometry; glow: BufferGeometry } | null {
    const r = course.room;
    if (!r) return null;
    const f = new LocalFrame(r.cx, r.cz, r.angle, r.floorY), H = r.ceilingY - r.floorY, m = new MeshBuilder(), glow = new MeshBuilder();
    const { u0, u1, v0, v1 } = r, lamps: RoomLamp[] = [];
    frameBox(solid, f, u0 - 1, u1 + 1, v0 - 1, v1 + 1, -0.6, 0, CARPET);
    frameBox(solid, f, u0 - 1, u1 + 1, v0 - 1, v1 + 1, H, H + 0.15, CEIL);
    // light panels in the ceiling, over each hole's middle and over the entrance
    for (let u = u0 + 2.5; u < u1; u += 5) for (const v of ROWS) {
        frameBox(m, f, u - 0.68, u + 0.68, v - 1.28, v + 1.28, H - 0.05, H, HOUSING, { top: false });
        m.quad(f.P(u - 0.6, v - 1.2, H - 0.051), f.P(u + 0.6, v - 1.2, H - 0.051), f.P(u + 0.6, v + 1.2, H - 0.051), f.P(u - 0.6, v + 1.2, H - 0.051), HOUSING, [0, -1, 0]);
        glow.quad(f.P(u - 0.6, v - 1.2, H - 0.055), f.P(u + 0.6, v - 1.2, H - 0.055), f.P(u + 0.6, v + 1.2, H - 0.055), f.P(u - 0.6, v + 1.2, H - 0.055), PANEL, [0, -1, 0]);
        for (const s of [-0.7, 0.7]) lamps.push({ at: f.P(u, v + s, H - 0.3), reach: 6.5, light: [0.4, 0.37, 0.31] });
    }
    // the floor: carpet in squares of a metre, two by two of a colour; the walls: a dark skirting, three painted stripes round the room
    const box: RoomBox = { u0, u1, v0, v1, y0: 0, y1: H, stands: [{ u0: COUNTER_AT[0], u1: COUNTER_AT[1], v0: COUNTER_AT[2], v1: COUNTER_AT[3] }] };
    roomTiles(m, f, box, { size: 1, colour: (i, j) => ((i >> 1) + (j >> 1)) % 2 ? CARPET : CARPET2 });
    sheet(m, f.P(u0, v0, H), f.N(u1 - u0, 0, 0), f.N(0, v1 - v0, 0), CEIL, [0, -1, 0], 1.25);
    const wall = (a: [number, number], b: [number, number], n: [number, number]) => {
        roomWall(m, f, a, b, n, 0, H, { plaster: WALL, skirting: SKIRT, trim: FRAME });
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), o = 0.006;
        for (const [y0, y1, col] of [[1.3, 1.42, STRIPE_B], [1.42, 1.5, STRIPE_Y], [1.5, 1.56, STRIPE_R]] as const)
            sheet(m, f.P(a[0] + n[0] * o, a[1] + n[1] * o, y0), f.N(b[0] - a[0], b[1] - a[1], 0), f.N(0, 0, y1 - y0), col, f.N(n[0], n[1], 0), Math.max(1.2, len / 24));
    };
    wall([u0, v0], [u1, v0], [0, 1]); wall([u1, v1], [u0, v1], [0, -1]);
    wall([u0, v1], [u0, v0], [1, 0]); wall([u1, v0], [u1, v1], [-1, 0]);
    frameBox(solid, f, u0 - 0.4, u0, v0 - 0.4, v1 + 0.4, 0, H, WALL); frameBox(solid, f, u1, u1 + 0.4, v0 - 0.4, v1 + 0.4, 0, H, WALL);
    frameBox(solid, f, u0, u1, v0 - 0.4, v0, 0, H, WALL); frameBox(solid, f, u0, u1, v1, v1 + 0.4, 0, H, WALL);
    // the stair door on the east wall (where "Gå upp" takes you), with UPP over it
    const dv = -20.5;
    frameBox(m, f, u1 - 0.03, u1 - 0.005, dv - 0.5, dv + 0.5, 0, 2.05, DOOR);
    frameBox(m, f, u1 - 0.06, u1 - 0.005, dv - 0.6, dv - 0.5, 0, 2.15, FRAME); frameBox(m, f, u1 - 0.06, u1 - 0.005, dv + 0.5, dv + 0.6, 0, 2.15, FRAME);
    frameBox(m, f, u1 - 0.06, u1 - 0.005, dv - 0.6, dv + 0.6, 2.05, 2.15, FRAME);
    bar(m, f.P(u1 - 0.08, dv - 0.35, 1.0), f.P(u1 - 0.08, dv - 0.15, 1.0), 0.015, FRAME, 4);
    labels.add(f.P(u1 - 0.07, dv - 0.5, 2.22), f.P(u1 - 0.07, dv + 0.5, 2.22), 0.32, board('#2e8a4e', '#fff', '↑ UT', ['Trappan upp']));
    // the counter by the entrance, with the course's board over it
    const [cu0, cu1, cv0, cv1] = COUNTER_AT;
    frameBox(m, f, cu0, cu1, cv0, cv1, 0, 1.0, COUNTER); frameBox(m, f, cu0 - 0.03, cu1 + 0.03, cv0 - 0.05, cv1 + 0.02, 1.0, 1.05, TOP);
    frameBox(solid, f, cu0, cu1, cv0, cv1, 0, 1.05, COUNTER);
    for (let k = 0; k < 6; k++) { const u = cu0 + 0.3 + k * 0.08; bar(m, f.P(u, cv0 + 0.25, 1.05), f.P(u + 0.02, cv0 + 0.1, 1.85), 0.008, k % 2 ? STRIPE_B : RED, 4); }
    labels.add(f.P(-99.0, v1 - 0.02, 1.75), f.P(-104.6, v1 - 0.02, 1.75), 0.9, board('#1d4f9e', '#f2c14e', course.name, ['18 hål · Hela familjen · Fri entré']), 2);
    return { lit: shadeCorners(bakeLamps(m.geometry(), lamps, [0.42, 0.41, 0.4]), f, box, 0.3, 0.7), glow: glow.geometry() };
}

/** The way down: a white door in the wall (facing `yaw`), a small sign over it, a lamp and a
 *  board beside it. Nothing to collide with: the wall it is in does that. */
export function buildEntrance(m: MeshBuilder, _solid: MeshBuilder, course: Course, labels: Labels) {
    const e = course.entrance;
    if (!e) return;
    // u out of the wall, v along it
    const out = [-Math.sin(e.yaw), -Math.cos(e.yaw)], f = new LocalFrame(e.x, e.z, Math.atan2(out[1]!, out[0]!), e.y);
    const WHITE = c('#f1f0ec');
    frameBox(m, f, 0, 0.03, -0.46, 0.46, -0.05, 2.08, WHITE);
    frameBox(m, f, 0, 0.06, -0.54, -0.46, -0.05, 2.16, WHITE); frameBox(m, f, 0, 0.06, 0.46, 0.54, -0.05, 2.16, WHITE); frameBox(m, f, 0, 0.06, -0.54, 0.54, 2.08, 2.16, WHITE);
    frameBox(m, f, 0.03, 0.035, -0.3, 0.3, 1.25, 1.8, c('#9fc4dd'));
    bar(m, f.P(0.07, 0.3, 1.02), f.P(0.07, 0.38, 1.02), 0.014, FRAME, 4);
    frameBox(m, f, -0.02, 0.12, -0.9, 0.9, -0.12, -0.04, CONCRETE);
    // the small sign over the door, and the course's board beside it
    labels.add(f.P(0.065, 0.45, 2.22), f.P(0.065, -0.45, 2.22), 0.3, board('#ffffff', '#2e3a5c', 'BANGOLF', ['18 hål · i källaren']));
    labels.add(f.P(0.02, -0.68, 0.12), f.P(0.02, -1.22, 0.12), 0.62, board('#2e3a5c', '#f2c14e', '⛳', ['Bangolf', 'Öppet alla dagar']));
    // a lamp over the sign
    frameBox(m, f, 0, 0.18, -0.1, 0.1, 2.65, 2.7, CABIN_TRIM);
    frameBox(m, f, 0.04, 0.16, -0.08, 0.08, 2.58, 2.65, c('#fff6d8'));
}
