// The black wooden house on Skolgatan south of the pizzeria: two storeys of black boards with white
// three-light windows, its gable to the north, a pale dormer on the garden side. See refs.md.
import { Color } from 'three';
import { FacadeStyle, chimney, dormer, downpipe, endFace, gableRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BOARD = new Color('#25272a'), WHITE = new Color('#eeede8'), STONE = new Color('#85827b'), ROOF = new Color('#3c3d3f'), PALE = new Color('#d5d4cd');
const FL = 0.45, EAVE = 6.0, RIDGE = 9.0;

export default detail('Skolgatan black house', (s) => {
    const { m, f, walls } = s;
    const W = s.g.obb.wid / 2, L = s.g.obb.len / 2;
    for (const w of walls) {
        w.boards(0, w.len, FL, EAVE, BOARD, 0.4);
        w.plain(0, w.len, s.low, FL, STONE);
    }
    const o = plainWindow(WHITE, 3, { casingW: 0.1 }), two = plainWindow(WHITE, 2, { casingW: 0.1 });
    const street = s.near(350.6, -512.5).w, garden = s.near(358.5, -511).w, north = s.near(355.5, -517.8).w, south = s.near(353.7, -505.6).w;
    windowRow(street, 3, FL + 0.8, 1.6, 1.3, o);
    windowRow(street, 3, FL + 3.4, 1.6, 1.25, o);
    for (const w of [north, south]) {
        windowRow(w, 2, FL + 0.8, 1.25, 1.3, two);
        windowRow(w, 2, FL + 3.4, 1.25, 1.25, two);
        downpipe(w, 0.15, 0.2, EAVE - 0.2, WHITE);
    }
    const da = garden.len * 0.5;
    garden.door(da, FL + 0.02, 1.0, 2.1, { colour: new Color('#3f5a4c'), casing: WHITE, glazed: 0.35, crown: true });
    garden.block(da - 1.0, da + 1.0, FL + 2.55, FL + 2.7, 0, 1.2, ROOF);
    stoop(s, garden, da, FL);
    windowRow(garden, 3, FL + 0.8, 1.25, 1.3, two, 0, garden.len, [1]);
    windowRow(garden, 3, FL + 3.4, 1.25, 1.25, two);
    for (const d of [-1, 1] as const) {
        endFace(m, f, d * L, d, [[-W, EAVE], [0, RIDGE - 0.1], [W, EAVE]], BOARD, FacadeStyle.Boards);
    }
    // the attic windows in the gables
    for (const w of [north, south]) {
        w.block(w.len / 2 - 0.65, w.len / 2 + 0.65, EAVE + 0.55, EAVE + 1.6, 0, 0.03, WHITE);
        for (const d of [-0.3, 0.3]) w.pane(w.len / 2 + d - 0.25, w.len / 2 + d + 0.25, EAVE + 0.65, EAVE + 1.5, 0.04, 0.3);
    }
    const roof = { u0: -L, u1: L, W, eave: EAVE + 0.1, ridge: RIDGE, over: 0.45, gableOver: [0.4, 0.4] as [number, number], thick: 0.16, colour: ROOF, under: BOARD, fascia: new Color('#1c1d1f') };
    gableRoof(m, f, roof);
    const dw = dormer(m, f, roof, { u: 0, side: -1, halfWidth: 1.5, inset: 0.5, eave: EAVE + 1.5, ridge: EAVE + 2.3, over: 0.25, colour: ROOF, under: WHITE, wall: PALE });
    windowRow(dw, 2, EAVE + 0.75, 0.9, 0.8, plainWindow(WHITE, 1));
    dw.done();
    chimney(m, f, 1.5, 0.6, RIDGE - 1, RIDGE + 0.7, new Color('#8a4a38'), 0.7);
    for (const w of walls) w.done();
});
