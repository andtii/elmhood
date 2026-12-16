// The low yellow house behind Tandvårdshuset: yellow boards, white trim, a dark hip roof with a small
// lantern. See refs.md.
import { Color } from 'three';
import { frameBox, hipRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const YELLOW = new Color('#dfb862'), WHITE = new Color('#f2f0e9'), STONE = new Color('#8c8881'), ROOF = new Color('#403e3f');
const FL = 0.3, EAVE = 2.9, RIDGE = 4.9;

export default detail('Danska vägen 7, the low house', (s) => {
    const { m, f, walls } = s;
    const W = s.g.obb.wid / 2, L = s.g.obb.len / 2;
    for (const w of walls) {
        w.boards(0, w.len, FL, EAVE - 0.1, YELLOW, 0.3);
        w.plain(0, w.len, s.low, FL, STONE);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, FL, EAVE - 0.1, 0, 0.05, WHITE);
    }
    hipRoof(m, f, { u0: -L, u1: L, W, eave: EAVE, ridge: RIDGE, over: 0.55, thick: 0.14, colour: ROOF, under: WHITE, fascia: WHITE });
    frameBox(m, f, -0.9, 0.9, -0.6, 0.6, RIDGE - 0.5, RIDGE + 0.35, WHITE);
    hipRoof(m, f, { u0: -0.9, u1: 0.9, W: 0.6, eave: RIDGE + 0.35, ridge: RIDGE + 0.75, over: 0.2, thick: 0.06, colour: new Color('#8fb3b5'), under: WHITE, fascia: WHITE });
    const o = plainWindow(WHITE, 2, { casingW: 0.12, transom: 0.66 });
    for (const w of walls) windowRow(w, w.len > 10 ? 4 : 2, FL + 0.85, 1.2, 1.35, o, 0, w.len, w.len > 10 && w.nv > 0.9 ? [1] : []);
    const front = walls.find((w) => w.len > 10 && w.nv > 0.9) ?? walls[0], a = front.len * 0.375;
    front.door(a, FL + 0.02, 1.0, 2.1, { colour: new Color('#5b4030'), casing: WHITE, glazed: 0.4, crown: true });
    stoop(s, front, a, FL);
    for (const w of walls) w.done();
});
