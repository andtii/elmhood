// Älmhults Veterinärklinik, Brogatan: a low yellow building under a shallow dark gable roof.
// See refs.md.
import { Color } from 'three';
import { FacadeStyle, barRail, endFace, gableRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const YELLOW = new Color('#dcae52'), WHITE = new Color('#f1efe8'), PLINTH = new Color('#807d77'), ROOF = new Color('#3b3d3f'), GREEN = new Color('#2f6b4f');
const FL = 0.15, EAVE = 3.2, RIDGE = 4.9;

export default detail('Älmhults Veterinärklinik', (s) => {
    const { m, f, walls } = s;
    const W = s.g.obb.wid / 2, L = s.g.obb.len / 2;
    for (const w of walls) {
        w.boards(0, w.len, FL, EAVE, YELLOW, 0.6);
        w.plain(0, w.len, s.low, FL, PLINTH);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, FL, EAVE, 0, 0.04, WHITE);
    }
    for (const d of [-1, 1] as const) endFace(m, f, d * L, d, [[-W, EAVE], [0, RIDGE - 0.1], [W, EAVE]], YELLOW, FacadeStyle.Boards);
    gableRoof(m, f, { u0: -L, u1: L, W, eave: EAVE + 0.08, ridge: RIDGE, over: 0.5, gableOver: [0.4, 0.4], thick: 0.14, colour: ROOF, under: WHITE, fascia: WHITE });
    const { w: front, a } = s.near(443.07, -540.66);
    front.door(a, FL + 0.02, 1.2, 2.1, { colour: GREEN, casing: WHITE, glazed: 0.6, crown: false });
    stoop(s, front, a, FL, 2.4);
    barRail(front, a - 1.2, a - 1.16, FL, 0.95, 0.9, WHITE, 1, 1);
    front.block(a - 1.2, a + 1.2, FL + 2.5, FL + 2.62, 0, 1.3, WHITE);
    for (const x of [a - 3.4, a + 3.4]) if (x > 1 && x < front.len - 1) front.window(x, FL + 0.8, 1.5, 1.3, plainWindow(WHITE, 2));
    s.signs.on(front, a, EAVE - 0.2, 4.8, 0.5, 0.06, { bg: '#f4f2ea', fg: '#2f6b4f', text: 'Älmhults Veterinärklinik' });
    for (const w of walls) if (w !== front) windowRow(w, Math.max(2, Math.round(w.len / 3.6)), FL + 0.85, 1.4, 1.25, plainWindow(WHITE, 2));
    for (const w of walls) w.done();
});
