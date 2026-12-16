// Tandvårdshuset, Danska vägen 7: the dental clinic in a yellow wooden villa of two storeys with
// white trim, a steep dark tile roof, a curved dormer to the street, two sheet-metal chimneys and
// small blue awnings. See refs.md.
import { Color } from 'three';
import { FacadeStyle, TileWall, awning, barePole, chimney, downpipe, endFace, flatRoof, gableRoof, plainWindow, stoop, wallFan, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const YELLOW = new Color('#dfb862'), WHITE = new Color('#f2f0e9'), STONE = new Color('#8c8881'), ROOF = new Color('#403e3f'), BLUE = new Color('#2f5d94'), STEEL = new Color('#7d8284'), DOOR = new Color('#5b4030');
const FL = 0.55, BELT = 3.35, EAVE = 6.0, RIDGE = 10.2;
const U0 = -6.6, U1 = 8.7, VC = -2.2, W = 5.0;   // the main house: v -7.2 (the street) .. 2.8

export default detail('Tandvårdshuset', (s) => {
    const { m, f, walls } = s;
    const { w: street, a: da } = s.near(462.91, -502.06);
    const west = s.near(453.5, -504).w, east = s.near(469, -509).w;
    for (const w of walls) {
        const annex = w.uv(w.len / 2, -0.2)[1] > 2.8;
        const top = annex ? 3.4 : EAVE;
        w.boards(0, w.len, FL, top, YELLOW, 0.3);
        w.plain(0, w.len, s.low, FL, STONE);
        if (!annex) w.belt(0, w.len, BELT - 0.1, 0.2, WHITE);
        for (const a of [0, w.len - 0.16]) if (w.len > 1) w.block(a, a + 0.16, FL, top, 0, 0.05, WHITE);
    }
    // the back wall of the main house above the annex
    const back = new TileWall(m, f, -8.7, 2.82, 1, 0, 0, 1, 17.4);
    back.boards(2.1, 17.4, 3.2, EAVE, YELLOW, 0.3);
    const ring: [number, number][] = [[-8.7, 0.4], [-8.7, 7.2], [0.9, 7.2], [0.9, 2.8], [-6.6, 2.8], [-6.6, 0.4]];
    flatRoof(m, f, ring, 3.35, 0.25, 0.16, ROOF, WHITE, WHITE);
    const rf = f.sub(0, VC, 0);
    for (const [u, d] of [[U0, -1], [U1, 1]] as const) endFace(m, rf, u, d, [[-W, EAVE], [0, RIDGE - 0.12], [W, EAVE]], YELLOW, FacadeStyle.Boards);
    gableRoof(m, rf, { u0: U0, u1: U1, W, eave: EAVE + 0.1, ridge: RIDGE, over: 0.5, gableOver: [0.45, 0.45], thick: 0.16, colour: ROOF, under: WHITE, fascia: WHITE });
    const o = plainWindow(WHITE, 2, { casingW: 0.12, transom: 0.66, crown: true });
    for (const w of [west, east]) {
        const c = w.len / 2;
        for (const y of [FL + 0.85, BELT + 0.75]) windowRow(w, 2, y, 1.3, 1.45, o, 1, w.len - 1);
        if (w === west) {
            w.block(0, w.len, EAVE - 0.1, EAVE + 0.1, 0, 0.06, WHITE);
            s.signs.add(w.at(c - 1.15, BELT + 0.55, 0.06), w.at(c + 1.15, BELT + 0.55, 0.06), 1.0, { bg: '#f6f5f0', fg: '#5c6a70', weight: '600', text: 'Tandvårdshuset' });
            awning(m, w, c, 1.6, EAVE + 2.45, BLUE, 0.4, 0.3, 0.12);
            for (const x of [c - (w.len - 2) / 4, c + (w.len - 2) / 4]) awning(m, w, x, 1.5, BELT + 2.35, BLUE, 0.45, 0.3, 0.12);
            w.block(c - 0.75, c + 0.75, EAVE + 0.85, EAVE + 2.35, 0, 0.04, WHITE);
            for (const e of [-0.32, 0.32]) w.pane(c + e - 0.27, c + e + 0.27, EAVE + 0.97, EAVE + 2.23, 0.05, 0.4);
        }
    }
    // the street side: the door, windows under blue awnings, the curved dormer
    street.door(da, FL + 0.02, 1.15, 2.2, { colour: DOOR, casing: WHITE, glazed: 0.5, crown: true });
    stoop(s, street, da, FL, 2.0);
    for (const x of [da - 5.4, da - 2.8, da + 2.8, da + 5.4]) if (x > 1 && x < street.len - 1) { street.window(x, FL + 0.85, 1.3, 1.45, o); awning(m, street, x, 1.5, FL + 2.5, BLUE, 0.5, 0.35, 0.12); }
    for (const x of [da - 5.4, da - 2.8, da, da + 2.8, da + 5.4]) if (x > 1 && x < street.len - 1) { street.window(x, BELT + 0.75, 1.2, 1.4, o); awning(m, street, x, 1.4, BELT + 2.3, BLUE, 0.45, 0.3, 0.12); }
    const dc = street.len * 0.42, r = 1.7, y0 = EAVE + 0.45;
    street.block(dc - r, dc + r, EAVE, y0, -0.3, 0.02, YELLOW);
    wallFan(street, dc, y0, r, 0, Math.PI, 0.02, YELLOW, 14);
    wallFan(street, dc, y0 + 0.75, 0.42, 0, Math.PI * 2, 0.05, WHITE, 14);
    wallFan(street, dc, y0 + 0.75, 0.33, 0, Math.PI * 2, 0.06, new Color('#2f3a46'), 14);
    for (let i = 0; i < 12; i++) {
        const t0 = (Math.PI * i) / 12, t1 = (Math.PI * (i + 1)) / 12;
        const P = (t: number, k: number, out: number) => street.at(dc + Math.cos(t) * k, y0 + Math.sin(t) * k, out);
        const n = street.at(dc + Math.cos((t0 + t1) / 2), y0 + Math.sin((t0 + t1) / 2), 0), c0 = street.at(dc, y0, 0);
        const out: [number, number, number] = [n[0] - c0[0], n[1] - c0[1], n[2] - c0[2]];
        m.quad(P(t0, r + 0.1, 0.25), P(t1, r + 0.1, 0.25), P(t1, r + 0.1, -3), P(t0, r + 0.1, -3), ROOF, out);
        m.quad(P(t0, r - 0.1, 0.25), P(t1, r - 0.1, 0.25), P(t1, r + 0.1, 0.25), P(t0, r + 0.1, 0.25), WHITE, street.n);
        m.quad(P(t0, r - 0.02, 0.25), P(t1, r - 0.02, 0.25), P(t1, r - 0.02, 0.02), P(t0, r - 0.02, 0.02), WHITE, [-out[0], -out[1], -out[2]]);
    }
    for (const x of [0.3, street.len - 0.3]) downpipe(street, x, 0.2, EAVE - 0.2, WHITE);
    for (const u of [-1.5, 3.2]) chimney(m, f, u, VC, RIDGE - 0.6, RIDGE + 1.1, STEEL, 0.9);
    const annex = s.near(462, -517.2).w;
    windowRow(annex, 3, FL + 0.85, 1.2, 1.3, o);
    windowRow(back, 3, BELT + 0.75, 1.2, 1.3, o, 9.8, 17);
    back.done();
    const north = s.near(455, -510).w;
    windowRow(north, 2, FL + 0.85, 1.2, 1.4, o);
    for (const [u, v] of [[3, -10.4], [-1, -10.6]]) barePole(m, f, u, v, s.ground(u, v), 9);
    for (const w of walls) w.done();
});
