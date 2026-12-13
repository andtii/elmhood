// Blackbird's room: its floor, walls and ceiling, what stands in it (pub.ts) and hangs on its walls
// (pub-art.ts), in the light of its own lamps. Steps for hall/room.ts, each a few milliseconds.
import { Color, type BufferGeometry } from 'three';
import { bakeLamps, frameBox, LocalFrame, MeshBuilder, sheet, type RoomLamp, type V3 } from '@elmhood/town-kit';
import type { RoomOptions } from '../../../../../apps/client/src/hall/room.ts';
import { hangPictures, type Hung } from '../../../../../apps/client/src/hall/pictures.ts';
import { ART, pubArt, type ArtName } from './pub-art.ts';
import { BAR, CEIL, DOOR, FLOOR, POOL, ROOM, VR, WINDOW, furnish } from './pub.ts';

const C = {
    plank: ['#70503a', '#664832', '#7a583f', '#6b4c38'].map((c) => new Color(c)), tile: [new Color('#8d877f'), new Color('#857f78')],
    wall: new Color('#54474a'), brick: new Color('#8a5142'), low: new Color('#33292a'), trim: new Color('#241c1a'), frame: new Color('#3e4247'), door: new Color('#4a3023'),
};

export function roomSteps(f: LocalFrame): RoomOptions['steps'] {
    return (add) => {
        const m = new MeshBuilder(), glow = new MeshBuilder(), lamps: RoomLamp[] = [];
        let lit: BufferGeometry;
        return [
            () => shell(m, f),
            () => furnish({ m, glow, lamps }, f),
            () => { lit = m.geometry(); },
            () => { bakeLamps(lit, lamps, [0.3, 0.26, 0.28]); add('lit', lit); },
            () => add('glow', glow.geometry()),
            () => add('art', pictures(f), { picture: pubArt() }),
        ];
    };
}

/** Dark panes in the window and the doorway, while the room isn't drawn. */
export function lid(f: LocalFrame) {
    const m = new MeshBuilder(), k = new Color('#15171a'), v = VR + 0.14;
    for (const [u0, u1, y0, y1] of [[WINDOW.u0, WINDOW.u1, WINDOW.y0, WINDOW.y1], [DOOR.u - DOOR.w / 2, DOOR.u + DOOR.w / 2, FLOOR, FLOOR + DOOR.h]] as const)
        m.quad(f.P(u0, v, y0), f.P(u1, v, y0), f.P(u1, v, y1), f.P(u0, v, y1), k, f.N(0, -1, 0));
    return m.geometry();
}

function shell(m: MeshBuilder, f: LocalFrame) {
    const R = ROOM, n = (u: number, v: number, y: number): V3 => f.N(u, v, y);
    const wall = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, c: Color, nu: number, nv: number) => sheet(m, f.P(u0, v0, y0), n(u1 - u0, v1 - v0, 0), n(0, 0, y1 - y0), c, n(nu, nv, 0), 1);
    // the floor in boards along the room, the ceiling in square tiles
    const rows = Math.round((R.v1 - VR) / 0.45), b = (R.v1 - VR) / rows, len = (R.u1 - R.u0) / 8;
    for (let i = 0; i < rows; i++) for (let j = 0; j < 8; j++) {
        const v = VR + i * b, u = R.u0 + j * len;
        m.quad(f.P(u, v, FLOOR), f.P(u + len, v, FLOOR), f.P(u + len, v + b, FLOOR), f.P(u, v + b, FLOOR), C.plank[(i * 5 + j * 3 + ((i * j) % 3)) % 4]!, n(0, 0, 1));
    }
    const nu = 20, nv = 18, du = (R.u1 - R.u0) / nu, dv = (R.v1 - R.v0) / nv;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = R.u0 + i * du, v = R.v0 + j * dv;
        m.quad(f.P(u, v, CEIL), f.P(u + du, v, CEIL), f.P(u + du, v + dv, CEIL), f.P(u, v + dv, CEIL), C.tile[(i + j) % 2]!, n(0, 0, -1));
    }
    // the walls: dark boards to a rail, painted above; the north one is the house's own brick
    const rail = FLOOR + 1.1;
    for (const [u, s, c] of [[R.u0, 1, C.brick], [R.u1, -1, C.wall]] as const) { wall(u, VR, u, R.v1, FLOOR, rail, C.low, s, 0); wall(u, VR, u, R.v1, rail, CEIL, c, s, 0); }
    wall(R.u0, R.v1, R.u1, R.v1, FLOOR, rail, C.low, 0, -1); wall(R.u0, R.v1, R.u1, R.v1, rail, CEIL, C.wall, 0, -1);
    frameBox(m, f, R.u0, R.u0 + 0.04, R.v0, R.v1, rail, rail + 0.07, C.trim);
    frameBox(m, f, R.u1 - 0.04, R.u1, R.v0, R.v1, rail, rail + 0.07, C.trim);
    frameBox(m, f, R.u0, R.u1, R.v1 - 0.04, R.v1, rail, rail + 0.07, C.trim);
    // the front from inside: round the doorway and the window
    const d0 = DOOR.u - DOOR.w / 2, d1 = DOOR.u + DOOR.w / 2, W = WINDOW, top = FLOOR + DOOR.h;
    for (const [u0, u1, y0, y1] of [[R.u0, d0, FLOOR, CEIL], [d0, d1, top, CEIL], [d1, W.u0, FLOOR, CEIL], [W.u0, W.u1, FLOOR, W.y0], [W.u0, W.u1, W.y1, CEIL], [W.u1, R.u1, FLOOR, CEIL]] as const) wall(u0, R.v0, u1, R.v0, y0, y1, C.wall, 0, 1);
    for (const [u, s] of [[d0, 1], [d1, -1]] as const) wall(u, VR, u, R.v0, FLOOR, top, C.trim, s, 0);
    frameBox(m, f, W.u0, W.u1, R.v0, R.v0 + 0.16, W.y0 - 0.04, W.y0, C.trim);
    // the door to the kitchen and the one to the toilets, shut
    for (const u of [R.u0 + 1.0, R.u1 - 1.0]) {
        frameBox(m, f, u - 0.52, u + 0.52, R.v1 - 0.06, R.v1, FLOOR, FLOOR + 2.14, C.trim);
        frameBox(m, f, u - 0.44, u + 0.44, R.v1 - 0.08, R.v1 - 0.05, FLOOR, FLOOR + 2.06, C.door);
        frameBox(m, f, u + 0.3, u + 0.38, R.v1 - 0.13, R.v1 - 0.08, FLOOR + 1.0, FLOOR + 1.04, C.frame);
    }
}

/** The pictures on the walls. */
function pictures(f: LocalFrame): BufferGeometry {
    const R = ROOM, hung: Hung<ArtName>[] = [];
    const hang = (art: ArtName, u: number, v: number, y: number, w: number, h: number, nu: number, nv: number) => hung.push({ art, u, v, y: FLOOR + y, w, h, nu, nv });
    hang('board', R.u1, POOL.v, 1.45, 3.0, 1.125, -1, 0);
    hang('name', (BAR.u0 + BAR.u1) / 2, R.v1, 2.38, 2.2, 0.41, 0, -1);
    hang('menu', BAR.u1 + 0.55, R.v1, 1.2, 0.76, 1.0, 0, -1);
    hang('wc', R.u1 - 1.0, R.v1, 2.2, 0.24, 0.24, 0, -1);
    for (const [i, n] of (['record', 'bolt', 'star', 'burger', 'amp', 'mic'] as const).entries()) hang(n, R.u0, -16.1 + i * 1.5, 1.42, 0.62, 0.77, 1, 0);
    return hangPictures(f, ART, hung);
}
