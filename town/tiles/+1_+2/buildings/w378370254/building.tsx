// Carlqvist Bil, Skolgatan: a long grey metal hall under a shallow gable roof, its street side a
// ribbon of white windows, behind its own yard. See refs.md.
import { Color } from 'three';
import { bigDoor, endFace, gableRoof, plainWindow, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const METAL = new Color('#c6c9c9'), LOW = new Color('#a9adae'), TRIM = new Color('#e8e8e4'), ROOF = new Color('#8e9293'), DOOR = new Color('#8d9496'), DARK = new Color('#33383b');
const FL = -0.35, EAVE = 3.1, RIDGE = 4.7;

export default detail('Carlqvist Bil', (s) => {
    const { m, f, walls } = s;
    const { w: street, a } = s.near(411.04, -676.23);
    for (const w of walls) {
        w.panels(0, w.len, 1.0, EAVE, METAL, 1.0, 4);
        w.plain(0, w.len, s.low, 1.0, LOW);
    }
    const W = s.g.obb.wid / 2, L = s.g.obb.len / 2;
    for (const d of [-1, 1] as const) endFace(m, f, d * L, d, [[-W, EAVE], [0, RIDGE], [W, EAVE]], METAL);
    gableRoof(m, f, { u0: -L, u1: L, W, eave: EAVE + 0.1, ridge: RIDGE + 0.1, over: 0.4, gableOver: [0.3, 0.3], thick: 0.14, colour: ROOF, under: TRIM, fascia: TRIM });
    // the street side: the customers' door, and windows all along
    const gy = s.gnd(street, a);
    street.door(a, gy + 0.08, 1.7, 2.15, { colour: DARK, casing: TRIM, glazed: 0.85, double: true, sash: DARK, crown: false });
    street.block(a - 1.4, a + 1.4, gy + 2.45, gy + 2.6, 0, 1.2, TRIM);
    s.signs.add(street.at(a - 2.0, EAVE - 0.62, 0.05), street.at(a + 2.0, EAVE - 0.62, 0.05), 0.5, { bg: '#1d3557', fg: '#ffffff', weight: '800', text: 'CARLQVIST BIL' });
    const o = plainWindow(TRIM, 3);
    for (let x = 1.8; x < street.len - 1.2; x += 2.5) if (Math.abs(x - a) > 2.4) street.window(x, 1.05, 2.1, 1.1, o);
    const back = s.near(423, -663).w;
    windowRow(back, 5, 1.3, 2.0, 0.9, o, 11, back.len);
    for (const x of [3.2, 8.0]) bigDoor(back, x, s.gnd(back, x) + 0.02, 3.4, 2.7, DOOR);
    const south = s.near(409, -653).w;
    bigDoor(south, south.len / 2, s.gnd(south, south.len / 2) + 0.02, 4.0, 2.9, DOOR);
    const north = s.near(421, -681).w;
    north.door(3, s.gnd(north, 3) + 0.05, 1.0, 2.1, { colour: DOOR, casing: TRIM, glazed: 0, crown: false });
    windowRow(north, 2, 1.2, 1.6, 1.0, o, 5, north.len);
    for (const w of walls) w.done();
});
