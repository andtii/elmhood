// Skolgatan 11: a low bungalow of brown brick under a wide, low black tile roof. See refs.md.
import { Color } from 'three';
import { chimney, flatRoof, hipRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#62432f'), WOOD = new Color('#3a2a22'), WHITE = new Color('#e6e2d8'), ROOF = new Color('#2a2a2c'), STONE = new Color('#77736c');
const FL = 0.2, EAVE = 2.75;

export default detail('Skolgatan 11', (s) => {
    const { m, f, walls, ring } = s;
    for (const w of walls) {
        w.brick(0, w.len, FL, EAVE, BRICK);
        w.plain(0, w.len, s.low, FL, STONE);
    }
    flatRoof(m, f, ring, EAVE - 0.1, -0.03, 0.06, ROOF, WOOD, WOOD);
    const us = ring.map((p) => p[0]), W = s.g.obb.wid / 2;
    hipRoof(m, f, { u0: Math.min(...us), u1: Math.max(...us), W, eave: EAVE, ridge: EAVE + 2.6, over: 0.65, thick: 0.16, colour: ROOF, under: WOOD, fascia: WOOD });
    const o = plainWindow(WOOD, 2, { casingW: 0.06 });
    for (const w of walls) {
        if (w.len < 4) continue;
        windowRow(w, Math.max(1, Math.round(w.len / 3.4)), FL + 0.85, 1.6, 1.2, o);
    }
    const door = s.near(351, -677.5).w;
    door.door(0.75, FL + 0.02, 0.95, 2.1, { colour: new Color('#7a5a36'), casing: WHITE, glazed: 0.3, crown: false });
    stoop(s, door, 0.75, FL, 1.4);
    chimney(m, f, -1.5, 0.6, EAVE + 1.5, EAVE + 3.5, BRICK, 0.9);
    for (const w of walls) w.done();
});
