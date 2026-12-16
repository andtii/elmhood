// Skolgatan 11A: the tall pale house by the bend, cream brick below and light boards above, its gable
// to the street, a wide flat dormer on the north side, behind a high hedge. See refs.md.
import { Color } from 'three';
import { FacadeStyle, chimney, endFace, frameBox, gableRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BOARD = new Color('#d9dad6'), BRICK = new Color('#d5cbb4'), DARK = new Color('#2f2f31'), WHITE = new Color('#f0efeb'), STONE = new Color('#8c8983'), ROOF = new Color('#4b4a4b');
const FL = 0.4, EAVE = 4.7, RIDGE = 8.3;

export default detail('Skolgatan 11A', (s) => {
    const { m, f, walls } = s;
    const W = s.g.obb.wid / 2, L = s.g.obb.len / 2;
    const street = s.near(376, -693).w, back = s.near(367, -700).w, north = s.near(375, -702).w, garden = s.near(368, -692).w;
    for (const w of walls) {
        w.plain(0, w.len, s.low, FL, STONE);
        w.plain(0, w.len, FL, 2.9, w === north ? WHITE : BRICK);
        w.plain(0, w.len, 2.9, EAVE, BOARD);
        w.block(0, w.len, 2.86, 2.94, 0, 0.05, BOARD);
    }
    const o = plainWindow(DARK, 2, { casingW: 0.1 });
    for (const w of [street, back]) {
        windowRow(w, 2, FL + 0.95, 1.5, 1.1, o, 2.4, w.len - 2.4);
        windowRow(w, 2, 3.45, 1.5, 0.95, o, 3.2, w.len - 3.2);
    }
    north.door(2.0, FL + 0.02, 1.0, 2.1, { colour: new Color('#4a3a30'), casing: WHITE, glazed: 0.3, crown: false });
    stoop(s, north, 2.0, FL);
    windowRow(north, 2, FL + 0.9, 1.4, 1.2, o, 4.5, north.len);
    windowRow(garden, 3, FL + 0.9, 1.6, 1.2, o);
    for (const d of [-1, 1] as const) endFace(m, f, d * L, d, [[-W, EAVE], [0, RIDGE - 0.1], [W, EAVE]], BOARD, FacadeStyle.None);
    gableRoof(m, f, { u0: -L, u1: L, W, eave: EAVE + 0.1, ridge: RIDGE, over: 0.35, gableOver: [0.2, 0.2], thick: 0.14, colour: ROOF, under: WHITE, fascia: WHITE });
    // the box dormer towards the north: white, two dark windows, a flat roof
    const yd = EAVE + 0.1, hd = 2.2, v0 = -W + 0.25;
    frameBox(m, f, -2.9, 2.9, v0, -0.6, yd - 0.4, yd + hd, WHITE);
    frameBox(m, f, -3.1, 3.1, v0 - 0.25, -0.5, yd + hd, yd + hd + 0.15, DARK);
    for (const u of [-1.5, 1.5]) {
        frameBox(m, f, u - 0.95, u + 0.95, v0 - 0.05, v0, yd + 0.55, yd + 1.75, DARK);
        for (const e of [-0.45, 0.45]) north.pane(L - u + e - 0.4, L - u + e + 0.4, yd + 0.63, yd + 1.67, -0.19, 0.3 + e * 0.3);
    }
    chimney(m, f, 1.0, 0.8, RIDGE - 1, RIDGE + 1.0, WHITE, 0.8);
    for (const w of walls) w.done();
});
