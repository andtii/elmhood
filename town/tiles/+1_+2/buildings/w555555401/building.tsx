// Skolgatan 7: the white rendered villa with a steep black roof, a gable to the street, and a porch
// with an arched door under a black-railed balcony on the south side. See refs.md.
import { Color } from 'three';
import { LocalFrame, TileWall, archWindow, barRail, chimney, downpipe, endFace, gableRoof, hipRoof, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#efeee9'), FRAME = new Color('#f7f6f2'), STONE = new Color('#8f8c85'), ROOF = new Color('#26282b'), DARK = new Color('#1f2022'), DOOR = new Color('#4a2f20');
const FL = 0.5, EAVE = 5.7, RIDGE = 9.2;

export default detail('Skolgatan 7', (s) => {
    const { m, f, walls } = s;
    const o = plainWindow(FRAME, 2, { casingW: 0.07, transom: 0.68 });
    for (const w of walls) {
        const mid = w.uv(w.len / 2, -0.1);
        const top = (mid[0] < -0.2 ? EAVE - 2.2 : EAVE) - 0.15;
        w.plain(0, w.len, FL, top, WHITE);
        w.plain(0, w.len, s.low, FL, STONE);
    }
    // the main block (u 0 .. 9.3, v -6.8 .. 6.8) under a hip roof; the long axis runs along v
    const mf = f.sub(4.65, 0, Math.PI / 2);
    hipRoof(m, mf, { u0: -6.8, u1: 6.8, W: 4.65, eave: EAVE, ridge: RIDGE, over: 0.5, thick: 0.18, colour: ROOF, under: WHITE, fascia: DARK });
    // its inner west wall above the wing's roof
    const inner = new TileWall(m, f, 0, -2.35, 0, 1, -1, 0, 7.1);
    inner.plain(0, 7.1, EAVE - 2.4, EAVE - 0.15, WHITE);
    inner.done();
    // the wing (u -9.3 .. 0, v -2.3 .. 4.7), one storey and a half
    hipRoof(m, f.sub(-4.6, 1.2, 0), { u0: -4.7, u1: 6.5, W: 3.5, eave: EAVE - 2.2, ridge: EAVE + 0.2, over: 0.4, thick: 0.16, colour: ROOF, under: WHITE, fascia: DARK });
    // the street side: a gable in the middle
    const street = s.near(344, -609).w, south = s.near(337, -605).w, north = s.near(343, -617).w, west = s.near(326.5, -616).w;
    for (const y of [FL + 0.75, FL + 3.05]) windowRow(street, 4, y, 1.15, 1.45, o, 0.5, street.len - 0.5);
    const gf = new LocalFrame(...world(f, 9.3, 0), f.angle, f.base);
    endFace(m, gf, 0.02, 1, [[-2.8, EAVE - 0.3], [0, EAVE + 2.6], [2.8, EAVE - 0.3]], WHITE);
    gableRoof(m, gf, { u0: -4, u1: 0, W: 2.8, eave: EAVE - 0.2, ridge: EAVE + 2.7, over: 0.3, gableOver: [0, 0.35], thick: 0.14, colour: ROOF, under: WHITE, fascia: DARK });
    street.block(street.len / 2 - 0.5, street.len / 2 + 0.5, EAVE + 0.3, EAVE + 1.5, 0.02, 0.06, FRAME);
    street.pane(street.len / 2 - 0.42, street.len / 2 + 0.42, EAVE + 0.4, EAVE + 1.4, 0.07, 0.35);
    downpipe(street, 0.2, 0.2, EAVE - 0.3, DARK);
    downpipe(street, street.len - 0.2, 0.2, EAVE - 0.3, DARK);
    for (const y of [FL + 0.75, FL + 3.05]) windowRow(north, 2, y, 1.1, 1.45, o);
    // the south side: the arched door in a porch whose roof is a balcony
    const pa = south.len * 0.45, pw = 3.4, pd = 1.8, py = FL + 2.6;
    const [pu, pv] = south.uv(pa - pw / 2, pd);
    const porch = new TileWall(m, f, pu, pv, south.tu, south.tv, south.nu, south.nv, pw);
    porch.plain(0, pw, s.low, py, WHITE);
    archWindow(porch, pw / 2 - 1.15, FL + 0.9, 0.6, 1.0, plainWindow(FRAME, 1), FRAME, DARK);
    porch.door(pw / 2 + 0.25, FL + 0.02, 1.1, 2.2, { colour: DOOR, casing: FRAME, glazed: 0.3, crown: false, fanlight: 0.2 });
    porch.done();
    for (const a of [pa - pw / 2, pa + pw / 2 - 0.2]) south.block(a, a + 0.2, s.low, py, 0, pd, WHITE);
    south.block(pa - pw / 2 - 0.15, pa + pw / 2 + 0.15, py, py + 0.18, 0, pd + 0.15, WHITE);
    barRail(south, pa - pw / 2, pa + pw / 2, py + 0.18, 0.95, pd, DARK);
    for (const a of [pa - pw / 2, pa + pw / 2 - 0.04]) for (let d = 0.1; d < pd; d += 0.14) south.block(a, a + 0.03, py + 0.18, py + 1.13, d, d + 0.02, DARK);
    for (let i = 0; i < 3; i++) porch.block(pw / 2 - 0.6, pw / 2 + 1.1, s.low, FL - i * 0.17, 0, 0.5 + i * 0.3, STONE);
    south.door(pa, py + 0.2, 1.0, 2.0, { colour: FRAME, casing: FRAME, glazed: 0.8, crown: false });
    for (const a of [south.len - 1.3, 1.1]) for (const y of [FL + 0.75, FL + 3.05]) south.window(a, y, 0.95, 1.45, o);
    windowRow(s.near(329, -611).w, 3, FL + 0.8, 1.1, 1.4, o);
    windowRow(west, 2, FL + 0.8, 1.1, 1.4, o);
    const wn = s.near(332, -617).w;
    windowRow(wn, 3, FL + 0.8, 1.1, 1.4, o, 0, wn.len, [1]);
    wn.door(wn.len / 2, FL + 0.02, 1.0, 2.1, { colour: DOOR, casing: FRAME, glazed: 0.3, crown: false });
    stoop(s, wn, wn.len / 2, FL);
    chimney(m, f, 4.6, -1.5, RIDGE - 0.6, RIDGE + 0.9, WHITE, 0.8);
    for (const w of walls) w.done();
});

function world(f: LocalFrame, u: number, v: number): [number, number] {
    const [x, , z] = f.P(u, v, 0);
    return [x, z];
}
