// Danska vägen 9: Indo Asien Livs and the gym. The wing towards the street is a long low building of
// white boards under a pale shallow roof, its gable with big picture-covered windows; the hall
// behind is flat-roofed. See refs.md.
import { Color } from 'three';
import { FacadeStyle, bigDoor, clipU, endFace, flatRoof, gableRoof, plainWindow, windowRow, type TileWall } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#e4e4df'), HALL = new Color('#c9cbc9'), TRIM = new Color('#f2f1ec'), PLINTH = new Color('#85847f'), ROOF = new Color('#b4b7b8'), FLAT = new Color('#5d6062'), DARK = new Color('#2c2f31');
const FOIL = ['#4f9aa3', '#dfe9ea', '#7fb5b4', '#e8efe9', '#3f7f8c', '#b9d6d6'].map((c) => new Color(c));
const FL = 0.05, EAVE = 3.2, RIDGE = 5.3, TOP = 3.9;
// the wing: u -16.9 .. 26.9, v 6.2 .. 21.4
const V0 = 6.2, V1 = 21.4, U0 = -16.9, U1 = 26.9;

export default detail('Danska vägen 9', (s) => {
    const { m, f, walls, ring } = s;
    const gable = s.near(490, -526).w, west = s.near(472, -547).w, east = s.near(492, -541).w;
    for (const w of walls) {
        const wing = w === gable || w === west || w === east;
        const top = wing ? EAVE : w.uv(w.len / 2)[1] > V0 - 0.2 ? EAVE : TOP;
        if (wing) w.boards(0, w.len, 0.2, top, WHITE, 0.5); else w.panels(0, w.len, 0.2, top, HALL, 1.0, 4);
        w.plain(0, w.len, s.low, 0.2, PLINTH);
        if (!wing) w.block(0, w.len, top - 0.2, top + 0.1, 0, 0.06, TRIM);
    }
    const hall = clipU(ring.map(([u, v]) => [-v, u] as [number, number]), -V0, 30).map(([a, b]) => [b, -a] as [number, number]);
    flatRoof(m, f, hall, TOP - 0.06, -0.03, 0.14, FLAT, HALL, HALL);
    const vc = (V0 + V1) / 2, W = (V1 - V0) / 2, rf = f.sub(0, vc, 0);
    endFace(m, rf, U1, 1, [[-W, EAVE], [0, RIDGE - 0.1], [W, EAVE]], WHITE, FacadeStyle.Boards);
    endFace(m, rf, U0, -1, [[-W, EAVE], [0, RIDGE - 0.1], [W, EAVE]], WHITE, FacadeStyle.Boards);
    gableRoof(m, rf, { u0: U0, u1: U1, W, eave: EAVE + 0.08, ridge: RIDGE, over: 0.45, gableOver: [0.3, 0.6], thick: 0.14, colour: ROOF, under: TRIM, fascia: TRIM });
    // the windows covered with pictures: panels of pale and teal film in white frames
    const film = (w: TileWall, a: number, wd: number, y0: number, h: number, k: number) => {
        w.block(a - wd / 2 - 0.06, a + wd / 2 + 0.06, y0 - 0.06, y0 + h + 0.06, 0, 0.03, TRIM);
        const n = 4, r = 3;
        for (let i = 0; i < n; i++) for (let j = 0; j < r; j++)
            w.rect(a - wd / 2 + (wd * i) / n, a - wd / 2 + (wd * (i + 1)) / n, y0 + (h * j) / r, y0 + (h * (j + 1)) / r, 0.035, FOIL[(i * 5 + j * 7 + k * 3) % FOIL.length]);
    };
    for (const [i, a] of [2.2, 5.6, 9.0, 12.6].entries()) film(gable, a, 2.5, 0.55, 1.7, i);
    for (const [y, h, text] of [[0.55, 0.65, 'wellness'], [0.15, 0.4, 'STUDIO']] as const) s.signs.on(gable, gable.len / 2, EAVE + y, 3.2, h, 0.06, { bg: '#1b1c1e', fg: '#e9e9e4', weight: '500', text });
    // the car-park side: the grocer's, then the gym
    const shop = (x: number, z: number, bg: string, fg: string, text: string, wd: number) => {
        const { w, a } = s.near(x, z);
        w.door(a, Math.max(FL - 0.1, s.gnd(w, a) + 0.04), 1.8, 2.15, { colour: DARK, casing: TRIM, glazed: 0.85, double: true, sash: DARK, crown: false });
        w.block(a - 1.5, a + 1.5, 2.32, 2.42, 0, 1.2, TRIM);
        s.signs.add(w.at(a - wd / 2, 2.48, 0.07), w.at(a + wd / 2, 2.48, 0.07), 0.45, { bg, fg, weight: '800', text });
        return a;
    };
    const a1 = shop(479.43, -530.77, '#1f6b3a', '#f6f2df', 'INDO ASIEN LIVS', 4.6);
    const a2 = shop(469.48, -553.29, '#151618', '#f2f2f2', 'SCANDINAVIAN TRAINING CENTER', 5.6);
    for (let a = 2; a < west.len - 1.5; a += 3.3) {
        if (Math.abs(a - a1) < 2.8 || Math.abs(a - a2) < 2.8) continue;
        if (Math.abs(a - a1) < 10) film(west, a, 2.6, 0.55, 1.7, Math.round(a)); else west.window(a, 0.9, 2.2, 1.4, plainWindow(DARK, 2));
    }
    windowRow(east, 6, 1.1, 1.8, 1.1, plainWindow(TRIM, 2));
    for (const w of walls) {
        if (w === gable || w === west || w === east || w.len < 8) continue;
        const n = Math.floor(w.len / 6);
        for (let i = 0; i < n; i++) {
            const a = (w.len * (i + 0.5)) / n;
            if (i === 1) bigDoor(w, a, s.gnd(w, a) + 0.02, 3.0, 2.7, new Color('#8e9496')); else w.window(a, 1.8, 2.2, 0.8, plainWindow(TRIM, 3));
        }
    }
    for (const w of walls) w.done();
});
