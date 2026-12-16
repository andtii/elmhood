// The restaurant house by Handelsplatsen's car park (OSM w1425028633; Linnea & Basilika and A&M Sushi
// Bar): grey boards under a steep dark roof full of solar panels, a lower slope to the south, an
// outside stair up the east gable and a flat-roofed store before it. OSM's outline is much larger
// than the house, so it stands by what the pictures show. Sources and guesses in refs.md.
import { Color } from 'three';
import {
    CladWall, LocalFrame, blockWalls, downpipe, frameBox, glassEntrance, glassRow, glaze, groundIn, signFace, solidBoxes, steelDoor, type GenBuilding,
    type V3,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { linnea, sushi } from '../../marks.ts';

const DARK = new Color('#2b2e31'), PLINTH = new Color('#a9a7a1'), STEEL = new Color('#9aa0a3'), STEEL_DOOR = new Color('#565d63');
const BOARD = new Color('#85878a'), BATTEN = new Color('#6b6d70'), ROOF = new Color('#383b3f'), SEAM = new Color('#2c2f32'), SOLAR = new Color('#2a2728'), SOLAR_EDGE = new Color('#45413f'), SHED = new Color('#6f7275'), DOOR = new Color('#9aa39d'), WHITE = new Color('#f0f0ee'), RAIL = new Color('#b4b9bc');

/** u along the south front from its west end, v out over the terrace. */
const SW: [number, number] = [1379.6, -2.7], ANGLE = 0.165;
const FLOOR = 145.95, L = 25, D = 15.8;
const frame = () => new LocalFrame(SW[0], SW[1], ANGLE, FLOOR);
/** The south eave, where the low slope meets the steep one, the ridge and the north eave: [v, height]. */
const S: [number, number] = [0, 4], BREAK: [number, number] = [-5.5, 4.8], RIDGE: [number, number] = [-10.4, 9], NORTH: [number, number] = [-D, 3.7];
/** The store: its front edge and back edge across, its ends along. */
const STORE = { u0: 26.6, u1: 31.6, v0: -2.8, v1: -10.8, h: 2.9 };

/** The house and the store; OSM's outline is not used. */
export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [[0, L, -D, 0, -2, 6], [STORE.u0, STORE.u1, STORE.v1, STORE.v0, -2, STORE.h], [L, STORE.u0, STORE.v0 - 0.1, STORE.v0, -2, 2.1]]);

export default detail('linnea-basilika', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const { front, right: east, back: north, left: west } = blockWalls(m, f, 0, L, 0, -D);
    const boards = (w: CladWall, top: number) => { w.plain(0, w.len, -1.5, 0.2, PLINTH); w.panels(0, w.len, 0.2, top, BOARD, 4, 0.17); w.done(); };
    const win = (w: CladWall, a: number, y: number, wd: number, h: number) => { glaze(w, a, y, wd, h, { frame: DARK, fw: 0.08 }); w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, y - 0.12, y, 0, 0.12, DARK); w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, y + h, y + h + 0.1, 0, 0.08, DARK); };
    const batten = (w: CladWall, a: number, top: number) => w.block(a - 0.05, a + 0.05, 0.1, top, 0, 0.04, BATTEN);

    // ---- the south front: glass and the doors on the terrace, then a boarded wall with three windows
    glassRow(front, 0.5, 5.2, 0.1, 2.9, DARK, 1.4); glassEntrance(front, 7.4, 3.8, Math.max(0, gy(7.4, 0.6)) + 0.02, 2.8, DARK); glassRow(front, 9.6, 12, 0.1, 2.9, DARK, 1.2);
    for (const a of [15.6, 22.9]) win(front, a, 1, 1.3, 1.7);
    win(front, 19.2, 1, 1.3, 1.7);
    boards(front, S[1]);
    for (const a of [12.6, 14.1, 17.4, 21, 24.4]) batten(front, a, S[1]);
    downpipe(front, 24.3, gy(24.3, 0.4), S[1] - 0.3, DARK); downpipe(front, 12.7, gy(12.7, 0.4), S[1] - 0.3, DARK);

    // ---- the east gable: a window, the door at the top of the stair
    win(east, 2.2, 1, 1, 1.8);
    win(east, 9.1, 4.5, 1.4, 1.5);
    east.door(11.6, 4.4, 1.1, 2.1, { colour: BOARD, casing: BATTEN, casingW: 0.08, double: false, crown: false });
    steelDoor(east, 8, STEEL_DOOR, 1, 2.15, 0, gy(L + 0.6, -8));
    // (the gable's board wall stops at the eaves; its upper part is drawn round the openings)
    east.plain(0, D, -1.5, 0.2, PLINTH); east.panels(0, D, 0.2, 3.7, BOARD, 4, 0.17); east.panels(8, 12.6, 3.7, 6.6, BOARD, 4, 0.17);
    east.done();
    gable(east, 1);
    for (const [a, t] of [[3.4, 4.4], [6.8, 5.8], [10.4, 4.3], [13.6, 5.6]]) batten(east, a, t);
    frameBox(m, f, L, L + 0.14, -10.6, -10.4, 6.9, 7.05, WHITE);

    // ---- the west gable and the north side
    win(west, D - 10.4, 1, 1.6, 1.7); win(west, D - 10.4, 4.6, 1.4, 1.5); steelDoor(west, D - 3, STEEL_DOOR, 1, 2.15, 0, gy(-0.6, -3));
    west.plain(0, D, -1.5, 0.2, PLINTH); west.panels(0, D, 0.2, 3.7, BOARD, 4, 0.17); west.panels(D - 12.6, D - 8, 3.7, 6.6, BOARD, 4, 0.17);
    west.done();
    gable(west, -1);
    for (const a of [4, 9.5, 20]) win(north, a, 1.2, 1.2, 1.4);
    steelDoor(north, 14.5, STEEL_DOOR, 1.8, 2.15, 0, gy(L - 14.5, -D - 0.6));
    boards(north, NORTH[1]);
    for (const a of [0.3, 12, L - 0.3]) downpipe(north, a, gy(L - a, -D - 0.4), NORTH[1] - 0.2, DARK);

    /** What of a gable is over 3.7 m and round the panels its openings are in (8 to 12.6 m back, up to 6.6 m). */
    function gable(w: CladWall, dir: 1 | -1) {
        const q = (x: number, y: number): [number, number] => [dir > 0 ? x : D - x, y];
        const o = 3.7, l = 6.94, r = 6.84;
        for (const [x, y, z] of [
            [q(0, o), q(5.5, o), q(0, S[1])], [q(5.5, o), q(5.5, BREAK[1]), q(0, S[1])], [q(5.5, o), q(8, o), q(8, l)], [q(5.5, o), q(8, l), q(5.5, BREAK[1])],
            [q(8, 6.6), q(12.6, 6.6), q(10.4, RIDGE[1])], [q(8, 6.6), q(10.4, RIDGE[1]), q(8, l)], [q(12.6, 6.6), q(12.6, r), q(10.4, RIDGE[1])], [q(12.6, o), q(D, o), q(12.6, r)],
        ]) w.tri(x, y, z, BOARD);
    }

    // ---- the roof: three slopes, dark sheets with seams
    const o = 0.45, t = 0.16;
    const slope = (a: [number, number], b: [number, number], da: number, db: number) => {
        const k = (b[1] - a[1]) / (b[0] - a[0]), A: [number, number] = [a[0] + da, a[1] + k * da + t], B: [number, number] = [b[0] + db, b[1] + k * db + t];
        const nv = b[1] > a[1] === b[0] < a[0] ? 1 : -1, n = f.N(0, Math.abs(k) * nv, 1);
        m.quad(f.P(-o, A[0], A[1]), f.P(L + o, A[0], A[1]), f.P(L + o, B[0], B[1]), f.P(-o, B[0], B[1]), ROOF, n);
        for (let u = 0; u <= L; u += 0.62) m.quad(f.P(u, A[0], A[1] + 0.035), f.P(u, B[0], B[1] + 0.035), f.P(u, B[0], B[1]), f.P(u, A[0], A[1]), SEAM, f.N(1, 0, 0.2));
        for (const [u, d] of [[-o, -1], [L + o, 1]] as const) m.quad(f.P(u, A[0], A[1] + 0.02), f.P(u, B[0], B[1] + 0.02), f.P(u, B[0], B[1] - 0.3), f.P(u, A[0], A[1] - 0.3), SEAM, f.N(d, 0, 0));
        m.quad(f.P(-o, A[0], A[1] - 0.18), f.P(L + o, A[0], A[1] - 0.18), f.P(L + o, B[0], B[1] - 0.18), f.P(-o, B[0], B[1] - 0.18), BATTEN, [0, -1, 0]);
    };
    slope(S, BREAK, o, 0); slope(BREAK, RIDGE, 0, 0); slope(NORTH, RIDGE, -o, 0);
    frameBox(m, f, -o, L + o, o - 0.02, o + 0.1, S[1] - 0.1, S[1] + 0.08, SEAM); frameBox(m, f, -o, L + o, -D - o - 0.1, -D - o + 0.02, NORTH[1] - 0.5, NORTH[1] - 0.3, SEAM);
    frameBox(m, f, -o, L + o, RIDGE[0] - 0.15, RIDGE[0] + 0.15, RIDGE[1] + t - 0.06, RIDGE[1] + t + 0.07, SEAM);
    // the solar panels: four rows up the steep slope, the topmost stopping short at the hood
    const up = (q: number, lift: number): [number, number] => [BREAK[0] + (RIDGE[0] - BREAK[0]) * q, BREAK[1] + (RIDGE[1] - BREAK[1]) * q + t + lift];
    for (let row = 0; row < 4; row++) {
        const q0 = 0.06 + row * 0.22, q1 = q0 + 0.21, end = row === 3 ? 19.5 : 23.6, [v0, y0] = up(q0, 0.12), [v1, y1] = up(q1, 0.12), P = (u: number, v: number, y: number): V3 => f.P(u, v, y);
        m.quad(P(0.9, v0, y0), P(end, v0, y0), P(end, v1, y1), P(0.9, v1, y1), SOLAR, f.N(0, 0.86, 1));
        for (let u = 0.9; u <= end + 0.01; u += (end - 0.9) / Math.round((end - 0.9) / 1.75)) m.quad(P(u - 0.02, v0, y0 + 0.012), P(u + 0.02, v0, y0 + 0.012), P(u + 0.02, v1, y1 + 0.012), P(u - 0.02, v1, y1 + 0.012), SOLAR_EDGE, f.N(0, 0.86, 1));
        m.quad(P(0.9, v0, y0), P(end, v0, y0), P(end, v0, y0 - 0.1), P(0.9, v0, y0 - 0.1), DARK, f.N(0, 1, 0));
    }
    // the kitchen's hood on the ridge
    frameBox(m, f, 21.6, 23.2, -10.6, -9, 7.6, 10.1, ROOF);
    for (const [y0, y1, r] of [[10.1, 10.4, 1], [10.4, 11, 1.25], [11, 11.3, 0.95]]) frameBox(m, f, 22.4 - r, 22.4 + r, -9.8 - r, -9.8 + r, y0, y1, SEAM);

    // ---- the two signs on the south eave
    for (const [u, style] of [[1.9, linnea], [5.5, sushi]] as const) {
        for (const d of [-1.2, 1.2]) frameBox(m, f, u + d - 0.04, u + d + 0.04, 0.3, 0.38, 4, 4.3, DARK);
        frameBox(m, f, u - 1.65, u + 1.65, 0.28, 0.4, 4.25, 5.65, DARK);
        s.marks.add([f.P(u - 1.6, 0.42, 4.3), f.P(u + 1.6, 0.42, 4.3)], 1.3, style);
    }

    // ---- the stair up the east gable to its landing
    const ST = { u0: L + 0.05, u1: L + 1.25 };
    frameBox(m, f, ST.u0, ST.u1, -13.2, -10.6, 4.28, 4.38, STEEL);
    for (let i = 0; i < 22; i++) { const k = i / 22, v = -10.6 + 6.2 * (1 - k) , y = 4.3 * k + 0.1; frameBox(m, f, ST.u0, ST.u1, v - 0.28, v, y, y + 0.04, STEEL); }
    for (const u of [ST.u0, ST.u1]) {
        const line = (y: number) => m.quad(f.P(u, -4.4, 0.1 + y), f.P(u, -10.6, 4.38 + y), f.P(u, -10.6, 4.44 + y), f.P(u, -4.4, 0.16 + y), RAIL, f.N(u === ST.u0 ? -1 : 1, 0, 0));
        for (const y of [0.5, 1]) line(y);
        line(-0.1);
        for (let i = 0; i <= 5; i++) { const v = -4.4 - i * 1.24, y = 0.1 + (4.28 * i) / 5; frameBox(m, f, u - 0.02, u + 0.02, v - 0.02, v + 0.02, y, y + 1.02, RAIL); }
    }
    for (const y of [4.9, 5.4]) { frameBox(m, f, ST.u1 - 0.02, ST.u1 + 0.02, -13.2, -10.6, y, y + 0.05, RAIL); frameBox(m, f, ST.u0, ST.u1, -13.22, -13.18, y, y + 0.05, RAIL); }
    for (const v of [-13.2, -11.9, -10.6]) frameBox(m, f, ST.u1 - 0.03, ST.u1 + 0.03, v - 0.03, v + 0.03, -0.3, 5.45, RAIL);

    // ---- the store in ribbed sheets, its boards and gates
    const st = blockWalls(m, f, STORE.u0, STORE.u1, STORE.v0, STORE.v1);
    steelDoor(st.front, 1.6, DOOR, 1, 2.15, 0, gy(STORE.u0 + 1.6, STORE.v0 + 0.5));
    for (const w of [st.front, st.right, st.back, st.left]) { w.metal(0, w.len, -1, STORE.h, SHED); w.done(); w.block(-0.1, w.len + 0.1, STORE.h - 0.06, STORE.h + 0.14, 0, 0.1, SEAM); }
    frameBox(m, f, STORE.u0, STORE.u1, STORE.v1, STORE.v0, STORE.h, STORE.h + 0.08, ROOF);
    for (const [a, style] of [[2.1, linnea], [5.9, sushi]] as const) { st.right.block(a - 1.72, a + 1.72, 1.08, 2.62, 0, 0.08, DARK); s.marks.add(signFace(st.right, a, 1.12, 3.36, 0.1), 1.46, style); st.right.block(a - 1.7, a + 1.7, 2.74, 2.82, 0.1, 0.3, WHITE); }
    for (const v of [STORE.v0, STORE.v1]) { const gate = new CladWall(m, f, L, v, 1, 0, 0, 1, STORE.u0 - L), behind = new CladWall(m, f, STORE.u0, v - 0.06, -1, 0, 0, -1, STORE.u0 - L); for (const w of [gate, behind]) { w.metal(0, w.len, -0.6, 2.1, SHED); w.done(); } }
});
