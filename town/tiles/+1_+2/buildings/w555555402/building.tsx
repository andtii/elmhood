// Skolgatan 5: a red-brick house of two storeys, the upper one inside a dark gambrel roof, its gables
// north and south and a brick cross gable to the street. See refs.md.
import { Color } from 'three';
import { FacadeStyle, LocalFrame, TileWall, chimney, endFace, gableRoof, gambrel, plainWindow, stoop, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#9a5138'), WHITE = new Color('#ece9df'), STONE = new Color('#7f7b73'), ROOF = new Color('#40373a'), UNDER = new Color('#d9d4c6');
const FL = 0.6, EAVE = 3.5, KNEE = 6.2, RIDGE = 7.7;

export default detail('Skolgatan 5', (s) => {
    const { m, f, walls } = s;
    for (const w of walls) {
        w.brick(0, w.len, FL, w.uv(1)[1] > -5 && w.uv(1)[1] < -4.7 ? EAVE - 0.25 : EAVE, BRICK);
        w.plain(0, w.len, s.low, FL, STONE);
    }
    // main roof: u -8.8 .. 8.8, v -4.5 .. 5.8
    const vc = 0.65, W = 5.15, kw = 3.1, rf = f.sub(0, vc, 0);
    const o = plainWindow(WHITE, 2, { casingW: 0.1, transom: 0.68 });
    for (const d of [-1, 1] as const)
        endFace(m, rf, d * 8.8, d, [[-W, EAVE], [-kw, KNEE - 0.1], [0, RIDGE - 0.1], [kw, KNEE - 0.1], [W, EAVE]], BRICK, FacadeStyle.Brick);
    gambrel(m, rf, { u0: -8.8, u1: 8.8, W, eave: EAVE, knee: KNEE, kneeW: kw, ridge: RIDGE, colour: ROOF, under: UNDER });
    const north = s.near(334, -599).w, south = s.near(327, -582).w, street = s.near(337, -593).w, back = s.near(325.5, -592).w;
    for (const w of [north, south]) {
        windowRow(w, 3, FL + 0.85, 1.15, 1.45, o);
        // the upper windows sit in the gable's face
        for (const a of [w.len / 2 - 1.5, w.len / 2 + 1.5]) {
            w.block(a - 0.62, a + 0.62, EAVE + 0.55, EAVE + 2.05, 0, 0.04, WHITE);
            for (const e of [-0.29, 0.29]) w.pane(a + e - 0.24, a + e + 0.24, EAVE + 0.65, EAVE + 1.95, 0.05, 0.2 + a * 0.07);
        }
    }
    // the cross gable over the projection on the street
    const bay = s.near(336.2, -586.6).w;
    const cf = new LocalFrame(...center(f, 1.9, 0), f.angle + Math.PI / 2, f.base);
    const cW = 2.45, cEave = 5.2, cRidge = 7.0;
    const upper = new TileWall(m, f, 4.35, -5.83, -1, 0, 0, -1, 4.9);
    upper.brick(0, 4.9, EAVE - 0.2, cEave, BRICK);
    for (const a of [1.45, 3.45]) upper.window(a, EAVE + 0.35, 1.0, 1.3, o);
    endFace(m, cf, -5.83, -1, [[-cW, cEave], [0, cRidge - 0.1], [cW, cEave]], BRICK, FacadeStyle.Brick);
    for (const e of [-cW, cW]) {
        const q = new TileWall(m, f, 1.9 - e, -5.83, 0, 1, Math.sign(-e), 0, 4.5);
        q.brick(0, 4.5, EAVE - 0.2, cEave, BRICK);
        q.done();
    }
    upper.done();
    gableRoof(m, cf, { u0: -5.83, u1: 0.6, W: cW, eave: cEave, ridge: cRidge, over: 0.3, gableOver: [0.35, 0], thick: 0.14, colour: ROOF, under: UNDER, fascia: UNDER });
    bay.window(bay.len / 2, FL + 0.85, 1.6, 1.45, plainWindow(WHITE, 3, { casingW: 0.1 }));
    const da = street.len - 1.6;
    street.door(da, FL + 0.02, 1.05, 2.15, { colour: new Color('#5a3a24'), casing: WHITE, glazed: 0.4, crown: true });
    stoop(s, street, da, FL, 1.8);
    windowRow(street, 2, FL + 0.85, 1.15, 1.45, o, 0.4, street.len - 3);
    windowRow(back, 5, FL + 0.85, 1.15, 1.45, o);
    chimney(m, f, 1.2, vc, RIDGE - 0.6, RIDGE + 1.1, BRICK, 0.9);
    for (const w of walls) w.done();
});

function center(f: LocalFrame, u: number, v: number): [number, number] {
    const [x, , z] = f.P(u, v, 0);
    return [x, z];
}
