// IKEA Älmhult, Handelsvägen 4 (OSM w260544413): the big blue store with its yellow letters, the
// yellow entrance block to the north-west, the long yellow canopy along the front, the glazed plant
// hall at the south corner and the loading yard behind. Sources and guesses in refs.md.
import { Color } from 'three';
import {
    CladWall, LocalFrame, bar, bigDoor, frameBox, glassEntrance, glassRow, glaze, groundIn, signFace, solidBoxes, steelDoor, type GenBuilding,
    type MeshBuilder, type SolidBox,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { ikeaLetters, poster } from '../../ikea.ts';

const DARK = new Color('#2b2e31'), FRAME = new Color('#3a3f44'), STEEL = new Color('#9aa0a3');
const BLUE = new Color('#1b58bb'), BLUE_LOW = new Color('#184fae'), YELLOW = new Color('#f4c22a'), FASCIA = new Color('#fccb2a'), LETTER = new Color('#ffdb3a'), CONCRETE = new Color('#a9a79f'), CAP = new Color('#0e3a85'), ROOF = new Color('#8e9396'), SOFFIT = new Color('#6c7177');
const GALV = new Color('#9da3a6'), GREYBAND = new Color('#6d6e76'), GREYDOOR = new Color('#787e84'), WHITEDOOR = new Color('#dfe1e1'), RED = new Color('#c8202c'), POST = new Color('#7d8388'), BROWN = new Color('#6b4f45'), BUMPER = new Color('#e2b51d'), LIGHT = new Color('#c9d2d8');

/** u along the front to the right (from the north corner, towards the south-west), v out from it; y over the pavement before the entrance. */
const FLOOR = 146.5, ORIGIN: [number, number] = [1589.95, -2.25];
const frame = () => new LocalFrame(ORIGIN[0], ORIGIN[1], Math.atan2(71.26, -75.93), FLOOR);
/** The corners of the plan, in u and v: the store is square to its front. */
const E0 = 104.1, E1 = 135.4, EV = 7, LV = -17.1, WU = 175.4, GV = -97.9, GU = 107.9, SV = -126.6, YV = -130.7, NU = 8.7, NV = -117.7;
/** The roof, the higher part by the north corner, the entrance block and the plant hall; the glass of the plant hall. */
const T = 13.7, TN = 14.3, TE = 14.9, TG = 11.2, TALL = 30.3;
/** The canopy along the front: the higher end, the lower rest, how deep. */
const C0 = -10, CS = 25, CD = 6;
/** Where the yard's low bay of doors ends (along the wall from the plant hall), and how far out it comes. */
const BAY = 21.7, BAYOUT = 1.2, BAYTOP = 9.2;

const BOXES: SolidBox[] = [
    [0, E0, NV, 0, -3, TN], [E0, E1, GV, LV, -3, T], [E0, E1, LV, 4.5, -3, TE], [E0, E1, 4.5, EV, 4.3, TE], [E0 + 20, E1, 4.5, EV, -3, 4.3],
    [E1, WU, GV, LV, -3, T], [NU, GU, YV, NV, -3, T], [E0, GU, GV, NV, -3, T], [E0, GU, NV, GV, -3, T], [GU, WU, SV, GV, -3, TG], [GU - BAY, GU, YV - BAYOUT, YV, -3, BAYTOP],
];
const CANOPY_POSTS = Array.from({ length: 15 }, (_, i) => C0 + 0.5 + i * 8);

/** The block of the store, with the canopy one walks in under. */
export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [
    ...BOXES, [C0, CS, 0, CD, 5, 5.6], [CS, E0, 0, CD, 4.5, 5.1], ...CANOPY_POSTS.map((u) => [u - 0.1, u + 0.1, CD - 0.9, CD - 0.7, -1, 4.6] as const),
    ...[0.7, 8.3, 16.7].map((a) => [E0 + a - 0.3, E0 + a + 0.3, EV - 0.7, EV - 0.1, -1, 4.3] as const),
    [E1, E1 + 1.6, -17, -7.4, 5, 5.3], [E1 + 0.2, E1 + 1.6, -7.4, -7.2, 5, 6.3],
]);

/** A floodlight on an arm out over a sign. */
function flood(m: MeshBuilder, w: CladWall, a: number, y: number) {
    bar(m, w.at(a, y - 0.2, 0), w.at(a, y + 0.9, 1.6), 0.04, GALV, 4);
    w.block(a - 0.2, a + 0.2, y + 0.8, y + 1, 1.45, 1.8, DARK);
}

/** A steel stair up wall w: its landing from a0 to a1 at y, its flight going down to a2 at y2. */
function fireStair(m: MeshBuilder, w: CladWall, a0: number, a1: number, y: number, a2: number, y2: number) {
    const d = Math.sign(a2 - a0), L0 = Math.min(a0, a1), L1 = Math.max(a0, a1), edge = d > 0 ? L1 : L0, n = Math.max(4, Math.round((y - y2) / 0.19));
    w.block(L0, L1, y - 0.14, y, 0.05, 1.7, GALV);
    for (const a of [L0 + 0.1, L1 - 0.1]) for (const o of [0.25, 1.6]) bar(m, w.at(a, y2 - 1, o), w.at(a, y, o), 0.06, GALV, 5);
    for (let k = 0; k < n; k++) {
        const a = edge + ((a2 - edge) * (k + 0.5)) / n, yy = y - ((y - y2) * (k + 0.5)) / n;
        w.block(a - 0.15, a + 0.15, yy - 0.04, yy, 0.35, 1.65, STEEL);
    }
    for (const o of [0.35, 1.65]) {
        bar(m, w.at(edge, y - 0.1, o), w.at(a2, y2 - 0.1, o), 0.09, GALV, 4);
        for (const up of [0.55, 1.05]) bar(m, w.at(edge, y + up, o), w.at(a2, y2 + up, o), 0.025, GALV);
        for (let k = 0; k <= 5; k++) { const a = edge + ((a2 - edge) * k) / 5, yy = y - ((y - y2) * k) / 5; bar(m, w.at(a, yy - 0.1, o), w.at(a, yy + 1.05, o), 0.025, GALV); }
    }
    const far = d > 0 ? L0 : L1;
    for (const up of [0.55, 1.05]) { bar(m, w.at(L0, y + up, 1.65), w.at(L1, y + up, 1.65), 0.025, GALV); bar(m, w.at(far, y + up, 0.1), w.at(far, y + up, 1.65), 0.025, GALV); }
    for (const a of [L0, (L0 + L1) / 2, L1]) bar(m, w.at(a, y, 1.65), w.at(a, y + 1.05, 1.65), 0.025, GALV);
    w.door((a0 + a1) / 2, y, 1, 2.1, { colour: GREYDOOR, casing: GREYDOOR, casingW: 0.06, crown: false });
}

export default detail('IKEA Älmhult', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const wall = (u: number, v: number, du: number, dv: number, nu: number, nv: number, len: number) => new CladWall(m, f, u, v, du, dv, nu, nv, len);
    const gnd = (w: CladWall, a: number, out = 0.6) => { const p = w.at(a, 0, out); const dx = p[0] - f.cx, dz = p[2] - f.cz; return gy(dx * f.c + dz * f.s, -dx * f.s + dz * f.c); };
    /** Blue sheets over a concrete base from a0 to a1 up to y. */
    const clad = (w: CladWall, top: number, a0 = 0, a1 = w.len, base = 0.9, colour = BLUE) => {
        for (let a = a0; a < a1 - 0.01; a += 12) { const b = Math.min(a1, a + 12), g = Math.max(gnd(w, a), gnd(w, b)); w.plain(a, b, -4, g + base, CONCRETE); w.panels(a, b, g + base, top, colour, 6, 3.2); }
    };
    const cap = (w: CladWall, top: number, colour = CAP, a0 = 0, a1 = w.len) => w.block(a0, a1, top - 0.28, top + 0.08, 0, 0.07, colour);

    // ---- the front: dark window bands, the doors under the canopy
    const front = wall(0, 0, 1, 0, 0, 1, E0);
    ikeaLetters(front, 3.2, 15.8, 9.9, 12.9, LETTER);
    for (const a of [2.4, 6, 9.5, 13, 16.6]) flood(m, front, a, TN);
    front.block(9.3, 26.7, 6.3, 9.2, 0, 0.12, GREYBAND);
    glaze(front, 27.6, 6.3, 1.7, 2.9, { frame: FRAME, rows: 2 });
    front.block(30.3, 52, 6, 7.9, 0, 0.12, GREYBAND);
    glaze(front, 57, 5.4, 9.6, 2.9, { frame: FRAME, cols: 7 });
    glaze(front, 86.4, 7.4, 17.6, 0.75, { frame: LIGHT, cols: 9 });
    glaze(front, 99.7, 6.5, 4.2, 2.3, { frame: LIGHT, cols: 3, rows: 2 });
    glassRow(front, 18, 30, 0.5, 3.9, DARK, 1.5, 2);
    glassRow(front, 37, 44, 0.4, 3.6, DARK, 1.6); glassEntrance(front, 48, 6.5, 0.35, 3.3, DARK); glassRow(front, 52, 59, 0.4, 3.6, DARK, 1.6);
    for (const a of [34, 64.5, 72.4, 77.4]) steelDoor(front, a, GREYDOOR, a > 70 ? 1.8 : 1, 2.15, 0, gnd(front, a));
    glassEntrance(front, 86.6, 3.4, 0.1, 2.8, GREYDOOR); glassEntrance(front, 92.4, 3.4, 0.1, 2.8, GREYDOOR);
    clad(front, TN, 0, TALL, 0.35); clad(front, T, TALL, E0, 0.35); front.done();
    cap(front, TN, CAP, 0, TALL); cap(front, T, CAP, TALL, E0);

    // ---- the canopy: yellow edge, posts, lamps in its ceiling; a terrace on it by the restaurant
    for (const [u0, u1, y] of [[C0, CS, 5], [CS, E0, 4.5]]) {
        frameBox(m, f, u0, u1, 0.02, CD, y + 0.02, y + 0.52, ROOF);
        m.quad(f.P(u0, 0, y), f.P(u1, 0, y), f.P(u1, CD, y), f.P(u0, CD, y), SOFFIT, [0, -1, 0]);
        frameBox(m, f, u0 - 0.05, u1 + 0.05, CD, CD + 0.1, y - 0.04, y + 0.62, FASCIA);
        for (const u of [u0 - 0.05, u1 - 0.05]) frameBox(m, f, u, u + 0.1, 0.02, CD + 0.1, y - 0.04, y + 0.62, FASCIA);
        for (let u = u0 + 1; u < u1; u += 4) frameBox(m, f, u - 0.06, u + 0.06, 0.1, CD - 0.1, y - 0.22, y, POST);
    }
    frameBox(m, f, C0, 0, -0.6, 0.02, 5.02, 5.52, ROOF);
    for (const u of CANOPY_POSTS) { const y = u < CS ? 4.8 : 4.3; frameBox(m, f, u - 0.08, u + 0.08, CD - 0.88, CD - 0.72, -1, y, POST); if (u < 0) frameBox(m, f, u - 0.08, u + 0.08, 0.4, 0.56, -1, y, POST); }
    for (let u = 50; u <= 62; u += 1.5) bar(m, f.P(u, CD - 0.3, 5), f.P(u, CD - 0.3, 6.1), 0.03, GALV, 4);
    for (const y of [5.55, 6.1]) bar(m, f.P(50, CD - 0.3, y), f.P(62, CD - 0.3, y), 0.03, GALV, 4);

    // ---- the yellow entrance block: glass round its upper floor, the doors set back below
    const yf = wall(E0, EV, 1, 0, 0, 1, E1 - E0), ys = wall(E1, EV, 0, -1, 1, 0, EV - LV), yn = wall(E0, 0, 0, 1, -1, 0, EV), yi = wall(E0, 4.5, 1, 0, 0, 1, 20), yc = wall(E0 + 20, 4.5, 0, 1, -1, 0, EV - 4.5);
    glaze(yf, (2.9 + yf.len - 0.1) / 2, 6.2, yf.len - 3, 4, { frame: FRAME, cols: 12, rows: 2, fw: 0.1, depth: 0.2 });
    glaze(ys, 6, 6.2, 11.8, 4, { frame: FRAME, cols: 6, rows: 2, fw: 0.1, depth: 0.2 });
    s.signs.on(yf, 12, 4.75, 4.4, 1.15, 0.12, { text: 'Ingång', fg: '#c8202c', weight: '800' });
    yf.panels(0, yf.len, 4.3, TE, YELLOW, 1.9, 1); yf.plain(20, yf.len, -2, 0.3, CONCRETE); yf.panels(20, yf.len, 0.3, 4.3, YELLOW, 1.9, 1); yf.done();
    steelDoor(ys, 7.4, GREYDOOR, 1, 2.15, 0, gnd(ys, 7.4)); ys.door(14.6, 5.3, 1, 2.1, { colour: GREYDOOR, casing: GREYDOOR, casingW: 0.06, crown: false });
    ys.plain(0, ys.len, -2, 0.4, CONCRETE); ys.panels(0, ys.len, 0.4, TE, YELLOW, 1.9, 1); ys.done();
    yn.panels(0, yn.len, 4.3, TE, YELLOW, 1.9, 1); glassRow(yn, 0.1, 4.4, 0.2, 4.1, FRAME, 1.5); yn.plain(0, 4.5, -2, 4.3, YELLOW); yn.done();
    glassRow(yi, 0.2, 8, 0.15, 4.1, FRAME, 1.5, 2); glassRow(yi, 16.2, 19.9, 0.15, 4.1, FRAME, 1.3, 2); glassEntrance(yi, 12.1, 7.6, 0.1, 4, FRAME); yi.plain(0, 20, -2, 4.3, YELLOW); yi.done();
    yc.plain(0, yc.len, -2, 0.3, CONCRETE); yc.panels(0, yc.len, 0.3, 4.3, YELLOW, 1.9, 1); yc.done();
    m.quad(f.P(E0, 4.5, 4.3), f.P(E0 + 20, 4.5, 4.3), f.P(E0 + 20, EV, 4.3), f.P(E0, EV, 4.3), SOFFIT, [0, -1, 0]);
    for (const a of [0.7, 8.3, 16.7]) frameBox(m, f, E0 + a - 0.3, E0 + a + 0.3, EV - 0.72, EV - 0.12, -1.5, 4.3, CONCRETE);
    for (const [a0, a1, y0, y1] of [[9.9, 14.3, 3, 3.25], [9.9, 10.1, 0, 3], [14.1, 14.3, 0, 3]]) yi.block(a0, a1, y0, y1, 0, 1.3, FASCIA);
    for (const [w, top] of [[yf, TE], [ys, TE], [yn, TE]] as const) cap(w, top, YELLOW);
    for (const [u0, v0, u1, v1] of [[E0 + 0.3, EV - 0.3, E1 - 0.3, EV - 0.3], [E1 - 0.3, EV - 0.3, E1 - 0.3, LV + 1], [E0 + 0.3, EV - 0.3, E0 + 0.3, 0.6]]) {
        bar(m, f.P(u0, v0, TE + 0.95), f.P(u1, v1, TE + 0.95), 0.06, GALV, 4);
        const n = 6; for (let k = 0; k <= n; k++) { const u = u0 + ((u1 - u0) * k) / n, v = v0 + ((v1 - v0) * k) / n; bar(m, f.P(u, v, TE), f.P(u, v, TE + 0.95), 0.04, GALV); }
    }

    // ---- the blue wall beside it: the restaurant's window, the letters, the stair down along it
    const lw = wall(E1, LV, 1, 0, 0, 1, WU - E1);
    glaze(lw, 7.4, 6.6, 13.4, 2.5, { frame: LIGHT, cols: 10, rows: 2, fw: 0.1 });
    ikeaLetters(lw, 17.5, 37.4, 9.4, 13, LETTER, 0.35);
    for (const a of [18, 23, 28, 33, 38]) flood(m, lw, a, T);
    lw.door(15.6, gnd(lw, 15.6) + 0.1, 1.8, 2.1, { colour: BROWN, casing: BROWN, casingW: 0.08, double: true, crown: false });
    frameBox(m, f, E1, E1 + 1.6, LV, -7.4, 5.1, 5.3, GALV);
    for (const v of [LV + 3, -11, -7.5]) bar(m, f.P(E1 + 1.5, v, -1), f.P(E1 + 1.5, v, 5.1), 0.06, GALV, 5);
    for (const y of [5.8, 6.35]) { bar(m, f.P(E1 + 1.55, LV + 1.6, y), f.P(E1 + 1.55, -7.4, y), 0.025, GALV); bar(m, f.P(E1, -7.4, y), f.P(E1 + 1.55, -7.4, y), 0.025, GALV); }
    {
        const g = gnd(lw, 12), n = 28, a0 = 1.6, a1 = 11.4;
        for (let k = 0; k < n; k++) { const a = a0 + ((a1 - a0) * (k + 0.5)) / n, y = 5.3 - ((5.3 - g) * (k + 0.5)) / n; lw.block(a - 0.18, a + 0.18, y - 0.04, y, 0.2, 1.5, STEEL); }
        for (const o of [0.2, 1.5]) { bar(m, lw.at(a0, 5.2, o), lw.at(a1, g, o), 0.09, GALV, 4); for (const up of [0.55, 1.05]) bar(m, lw.at(a0, 5.3 + up, o), lw.at(a1, g + up, o), 0.025, GALV); for (let k = 0; k <= 6; k++) { const a = a0 + ((a1 - a0) * k) / 6, y = 5.3 - ((5.3 - g) * k) / 6; bar(m, lw.at(a, y, o), lw.at(a, y + 1.05, o), 0.025, GALV); } }
    }
    clad(lw, T); lw.done(); cap(lw, T);

    // ---- the south-west side: letters, a poster, two fire stairs
    const sw = wall(WU, LV, 0, -1, 1, 0, LV - GV);
    ikeaLetters(sw, 3, 18.5, 9.2, 12.6, LETTER, 0.35);
    s.marks.add(signFace(sw, 40, 4.6, 12.5, 0.1), 8, poster);
    for (const a of [35, 38.4, 41.8, 45]) flood(m, sw, a, T);
    fireStair(m, sw, 18.5, 21.5, gnd(sw, 20, 1) + 4.2, 32, gnd(sw, 32, 1));
    fireStair(m, sw, 57.5, 60.6, gnd(sw, 59, 1) + 4.2, 71.4, gnd(sw, 71, 1));
    sw.block(76, 78, 7.2, 8.2, 0, 0.06, DARK);
    clad(sw, T); sw.done(); cap(sw, T);

    // ---- the plant hall: glass to the ground on both sides, blue above
    const g1 = wall(WU, GV, 0, -1, 1, 0, GV - SV), g2 = wall(WU, SV, -1, 0, 0, -1, WU - GU), gi = wall(GU, GV, 0, -1, 1, 0, GV - YV), gb = wall(WU, GV, -1, 0, 0, -1, WU - GU);
    glaze(g1, 2, 2, 3.4, 5.6, { frame: FRAME, cols: 3, rows: 3 }); glassEntrance(g1, 5.3, 3, 2, 4, GREYDOOR);
    for (let k = 0; k < 5; k++) { const a0 = 7 + k * 4.3; glaze(g1, a0 + 2.1, 2, 4.2, 5.8, { frame: GREYDOOR, cols: 2, rows: 3, fw: 0.12, depth: 0.2 }); }
    for (let k = 0; k < 11; k++) { const a0 = 0.3 + k * 4.35; glaze(g2, a0 + 2.1, 2.4, 4.2, 5.6, { frame: GREYDOOR, cols: 2, rows: 2, fw: 0.12, depth: 0.2 }); }
    bigDoor(g2, 51.4, 5.4, 2.5, 2.2, STEEL);
    for (const a of [54.6, 58, 60.2, 62.6, 64.8]) steelDoor(g2, a, GREYDOOR, 1, 2.15, 0, gnd(g2, a) + 0.1);
    g2.block(51, 52.2, 8.3, 8.8, 0, 0.1, STEEL);
    g1.plain(0, g1.len, -4, 2, CONCRETE); g1.panels(0, g1.len, 2, TG, BLUE, 5.7, 3); g1.done();
    g2.plain(0, 48.6, -4, 2.4, CONCRETE); g2.panels(0, 48.6, 2.4, TG, BLUE, 5.7, 3); clad(g2, TG, 48.6, g2.len, 0.8); g2.done();
    for (const w of [g1, g2]) cap(w, TG);
    gi.panels(0, GV - SV, TG - 0.2, T, BLUE, 6, 3.2); gi.panels(GV - SV, gi.len, -2, T, BLUE, 6, 3.2); gi.done(); cap(gi, T);
    gb.panels(0, gb.len, TG - 0.2, T, BLUE, 6, 3.2); gb.done(); cap(gb, T);

    // ---- the loading yard: five white doors in a low bay, the docks under their steel walk, the poster, the letters
    const se = wall(GU, YV, -1, 0, 0, -1, GU - NU), bay = wall(GU, YV - BAYOUT, -1, 0, 0, -1, BAY);
    const yard = Math.max(gnd(bay, 2), gnd(bay, 20));
    for (const [i, t] of ['A', 'B', 'C', 'D', 'E'].entries()) {
        const a = 2.4 + i * 4.15;
        bigDoor(bay, a, gnd(bay, a, 1) + 0.1, 3.2, 3, WHITEDOOR);
        s.signs.on(bay, a, yard + 3.4, 0.7, 0.7, 0.06, { text: t, fg: '#f2f2f0' });
    }
    clad(bay, BAYTOP, 0, BAY, 0.4, BLUE_LOW); bay.done(); cap(bay, BAYTOP);
    frameBox(m, f, GU - BAY + 0.02, GU - 0.02, YV - BAYOUT, YV, BAYTOP - 0.1, BAYTOP, ROOF);
    for (const [u, nu] of [[GU, 1], [GU - BAY, -1]]) m.quad(f.P(u, YV, -4), f.P(u, YV - BAYOUT, -4), f.P(u, YV - BAYOUT, BAYTOP), f.P(u, YV, BAYTOP), BLUE_LOW, f.N(nu, 0, 0));
    glaze(se, 13.5, 9.7, 16.4, 1.5, { frame: LIGHT, cols: 9 });
    steelDoor(se, 34.2, GREYDOOR, 1.8, 2.15, 0, gnd(se, 34));
    for (const a of [39.4, 43.6, 47.8, 55.4, 61.4, 66]) {
        const y = gnd(se, a, 1) + 0.9;
        bigDoor(se, a, y, 2.8, 2.9, GREYDOOR);
        se.block(a - 1.75, a - 1.42, y - 0.9, y + 3.3, 0, 0.7, DARK); se.block(a + 1.42, a + 1.75, y - 0.9, y + 3.3, 0, 0.7, DARK); se.block(a - 1.75, a + 1.75, y + 3, y + 3.5, 0, 0.7, DARK);
        for (const d of [-1.95, 1.95]) se.block(a + d - 0.08, a + d + 0.08, y - 1.2, y + 1.6, 0.6, 0.78, BUMPER);
    }
    {
        const y = gnd(se, 60, 1) + 4.6, a0 = 38, a1 = 86;
        se.block(a0, a1, y - 0.15, y, 0.02, 1.3, GALV);
        for (const up of [0.5, 1]) bar(m, se.at(a0, y + up, 1.28), se.at(a1, y + up, 1.28), 0.03, GALV);
        for (let a = a0; a <= a1; a += 2) { bar(m, se.at(a, y, 1.28), se.at(a, y + 1, 1.28), 0.025, GALV); if ((a - a0) % 8 < 1) bar(m, se.at(a, y - 1.2, 0), se.at(a, y - 0.1, 1.25), 0.04, GALV); }
        se.door(52.5, y, 1, 1.9, { colour: GREYDOOR, casing: GREYDOOR, casingW: 0.06, crown: false });
    }
    s.marks.add(signFace(se, 54.5, 9.3, 10, 0.14), 4.2, poster);
    for (const a of [49, 52, 55, 58, 61]) flood(m, se, a, T);
    ikeaLetters(se, 75, 93.5, 9.6, 12.9, LETTER, 0.35);
    clad(se, T, BAY, se.len); se.panels(0, BAY, BAYTOP - 0.2, T, BLUE, 6, 3.2); se.done(); cap(se, T);

    // ---- the east corner: a dock in the notch under a steel roof
    const ea = wall(NU, YV, 0, 1, -1, 0, NV - YV), ec = wall(NU, NV, -1, 0, 0, -1, NU);
    const eg = gnd(ea, 8, 1);
    bigDoor(ea, 8.6, eg + 0.8, 3, 3, GREYDOOR); bigDoor(ec, 4, gnd(ec, 4, 1) + 0.8, 3, 3, GREYDOOR);
    frameBox(m, f, 0.2, NU, YV + 2, NV, eg + 4.8, eg + 5.2, SOFFIT);
    for (let v = YV + 2.5; v < NV; v += 2.2) bar(m, f.P(0.3, v, eg + 5.2), f.P(NU, v, eg + 6.6), 0.05, GALV);
    for (const v of [YV + 2.2, NV - 0.4]) bar(m, f.P(0.4, v, 0), f.P(0.4, v, eg + 5), 0.08, GALV, 6);
    for (const w of [ea, ec]) { clad(w, T, 0, w.len, 1.2); w.done(); cap(w, T); }

    // ---- the north-east side: letters by both corners, the window bands, the doors
    const ne = wall(0, NV, 0, 1, -1, 0, -NV);
    ikeaLetters(ne, 103.6, 115.8, 9.5, 12.4, LETTER); ikeaLetters(ne, 3, 13, 9.4, 12.2, LETTER);
    for (const a of [103, 106.5, 110, 113.5, 116.8]) flood(m, ne, a, TN);
    glaze(ne, 110.4, 6.3, 13.8, 2.5, { frame: FRAME, cols: 10, rows: 2 });
    glaze(ne, 92, 6.8, 8, 1.6, { frame: FRAME, cols: 6 });
    for (const a of [114, 93, 76, 58, 36, 14]) steelDoor(ne, a, GREYDOOR, a === 93 ? 1.8 : 1, 2.15, 0, gnd(ne, a));
    bigDoor(ne, 108.6, gnd(ne, 108.6), 2.6, 2.7, GREYDOOR); bigDoor(ne, 86.5, gnd(ne, 86.5), 3, 3, GREYDOOR);
    clad(ne, TN, 0, ne.len, 0.5); ne.done(); cap(ne, TN);
    for (const a of [30, 50, 70, 88]) ne.block(a - 0.05, a + 0.05, 0.5, TN - 0.3, 0, 0.1, CAP);

    // ---- the roofs, and the step between the high part and the rest
    const roof = (u0: number, u1: number, v0: number, v1: number, y: number, c = ROOF) => m.quad(f.P(u0, v0, y), f.P(u1, v0, y), f.P(u1, v1, y), f.P(u0, v1, y), c, [0, 1, 0]);
    roof(0, TALL, NV, 0, TN); roof(TALL, E0, NV, 0, T); roof(E0, E1, LV, EV, TE); roof(E0, WU, GV, LV, T); roof(E0, GU, NV, GV, T); roof(NU, GU, YV, NV, T); roof(GU, WU, SV, GV, TG);
    m.quad(f.P(TALL, NV, T - 0.1), f.P(TALL, 0, T - 0.1), f.P(TALL, 0, TN + 0.08), f.P(TALL, NV, TN + 0.08), CAP, f.N(1, 0, 0));
    m.quad(f.P(0, NV, T - 0.1), f.P(TALL, NV, T - 0.1), f.P(TALL, NV, TN + 0.08), f.P(0, NV, TN + 0.08), CAP, f.N(0, -1, 0));
    m.quad(f.P(E0, LV, T - 0.1), f.P(E1, LV, T - 0.1), f.P(E1, LV, TE), f.P(E0, LV, TE), YELLOW, f.N(0, -1, 0));
    m.quad(f.P(E0, LV, T - 0.1), f.P(E0, 0, T - 0.1), f.P(E0, 0, TE), f.P(E0, LV, TE), YELLOW, f.N(-1, 0, 0));
    for (const [u, v, r, h] of [[20, -30, 3, 1.8], [55, -40, 2.5, 1.5], [80, -80, 4, 2], [120, -60, 3, 1.8], [150, -50, 2.2, 1.4], [50, -100, 3, 1.6], [20, -80, 2, 1.3]]) { const y = u < TALL ? TN : T; frameBox(m, f, u - r, u + r, v - r * 0.6, v + r * 0.6, y - 0.1, y + h, STEEL); }
});
