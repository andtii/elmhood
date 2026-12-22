// McDonald's, Handelsvägen 2B (OSM w1413571652): pale grey boards under a dark edge, dark green bays
// with the drive-through's hatches along the north-west side, rust-red slats at the corners, the
// golden M. Sources and guesses in refs.md.
import { Color } from 'three';
import {
    LocalFrame, blockWalls, downpipe, frameBox, glassEntrance, glassRow, glaze, groundIn, signFace, solidBoxes, steelDoor, type CladWall,
    type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { bigM } from '../../marks.ts';

const DARK = new Color('#2b2e31'), FRAME = new Color('#3a3f44'), PLINTH = new Color('#a9a7a1'), STEEL = new Color('#9aa0a3');
const BOARD = new Color('#a39e95'), GREEN = new Color('#1d3b2f'), SLAT = new Color('#8c4030'), SLAT_DARK = new Color('#5f2b22'), EDGE = new Color('#2f3336'), ROOF = new Color('#8f9295'), AWNING = new Color('#efeee9'), YELLOW = new Color('#f0b323'), HATCH = new Color('#20272a');

/** u along the drive-through side from the north corner to the west one, v out from it. */
const N: [number, number] = [1477.2, 176.7], W: [number, number] = [1457, 196.8];
const FLOOR = 146.05, L = Math.hypot(W[0] - N[0], W[1] - N[1]), D = 30.8, H = 6.2, YARD = 3.2;
const frame = () => new LocalFrame(N[0], N[1], Math.atan2(W[1] - N[1], W[0] - N[0]), FLOOR);

/** The building, and the walled yard at its north corner. */
export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [[0, L, -D, 0, -2, H], [-6, 0, -7, -0.6, -2, YARD]]);

/** A corner's slats, from a0 to a1. */
function slats(w: CladWall, a0: number, a1: number) {
    w.block(a0, a1, -0.4, H - 0.3, 0, 0.03, SLAT_DARK);
    for (let a = a0 + 0.06; a < a1 - 0.02; a += 0.19) w.block(a - 0.045, a + 0.045, -0.3, H - 0.32, 0.03, 0.13, SLAT);
}

/** A dark green bay from a0 to a1: a panel over an awning, and a drive-through hatch (or plain glass) under it. */
function bay(w: CladWall, a0: number, a1: number, hatch: boolean) {
    const a = (a0 + a1) / 2, wd = a1 - a0;
    w.plain(a0, a1, 3.7, H, GREEN);
    if (hatch) { w.plain(a0, a1, 0, 3.7, HATCH); glaze(w, a, 1.1, 1.5, 1.2, { frame: FRAME, cols: 2, fw: 0.06 }); w.block(a - 0.9, a + 0.9, 0.96, 1.08, 0, 0.12, AWNING); } else glassRow(w, a0 + 0.05, a1 - 0.05, 0.05, 3.55, FRAME, 1.3);
    w.block(a0 - 0.1, a1 + 0.1, 3.6, 3.75, 0, wd > 4 ? 1.3 : 0.9, AWNING);
    w.block(a0 - 0.1, a1 + 0.1, 3.55, 3.6, 0, wd > 4 ? 1.3 : 0.9, YELLOW);
}

export default detail('mcdonalds', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const { front: nw, right: sw, back: se, left: ne } = blockWalls(m, f, 0, L, 0, -D);
    const boards = (w: CladWall, spans: readonly (readonly [number, number])[]) => {
        for (const [a0, a1] of spans) { w.plain(a0, a1, -1.2, 0.1, PLINTH); w.panels(a0, a1, 0.1, H, BOARD, 3.6, 0.2); }
        w.done();
        w.block(-0.05, w.len + 0.05, H - 0.35, H + 0.12, 0, 0.1, EDGE);
    };

    // ---- the drive-through side: three bays, the name between them
    slats(nw, 0, 0.6); slats(nw, 27.3, L);
    for (const [a0, a1] of [[0.6, 2.9], [13.1, 15.6], [21.6, 24.4]] as const) bay(nw, a0, a1, true);
    for (const [a0, a1] of [[0.6, 2.9], [13.1, 15.6], [21.6, 24.4]] as const) nw.plain(a0, a1, -1.2, 0, PLINTH);
    downpipe(nw, 3.1, gy(3.1, 0.4), H - 0.3, DARK);
    boards(nw, [[0, 0.6], [2.9, 13.1], [15.6, 21.6], [24.4, L]]);
    s.signs.on(nw, 7.9, 4.35, 5.6, 0.95, 0.1, { text: "McDonald's", fg: '#e4e5e4', weight: '800', font: '"Helvetica Neue", Helvetica, Arial, sans-serif' });
    s.signs.on(nw, 18.6, 4.4, 2.2, 0.85, 0.1, { text: 'McCafé', fg: '#f2f2f0', weight: '800', italic: true, font: '"Snell Roundhand", "Brush Script MT", cursive' });
    s.marks.add(signFace(nw, 25.85, 4.1, 1.75, 0.1), 1.5, bigM);

    // ---- the guests' side, towards the car park: glass, the doors, the M again
    slats(sw, 0, 1.2); slats(sw, D - 1.2, D);
    sw.plain(1.2, 15.4, 3.7, H, GREEN);
    glassEntrance(sw, 8.3, 4.6, Math.max(0, gy(L + 0.6, -8.3)) + 0.03, 3, FRAME);
    glassRow(sw, 1.3, 5.9, 0.15, 3.5, FRAME, 1.5); glassRow(sw, 10.7, 15.3, 0.15, 3.5, FRAME, 1.5);
    sw.block(1.1, 15.5, 3.6, 3.75, 0, 1.3, AWNING); sw.block(1.1, 15.5, 3.55, 3.6, 0, 1.3, YELLOW);
    bay(sw, 19, 24, false);
    sw.plain(1.2, 15.4, 0, 3.7, EDGE); sw.plain(1.2, 24, -1.2, 0, PLINTH);
    boards(sw, [[0, 1.2], [15.4, 19], [24, D]]);
    s.marks.add(signFace(sw, 4, 4.15, 1.75, 0.1), 1.5, bigM);
    s.signs.on(sw, 10, 4.4, 5.6, 0.95, 0.1, { text: "McDonald's", fg: '#e4e5e4', weight: '800', font: '"Helvetica Neue", Helvetica, Arial, sans-serif' });

    // ---- the two other sides
    slats(se, 0, 0.8); bay(se, 3, 7.5, false); bay(se, 20, 22.4, false);
    for (const [a0, a1] of [[3, 7.5], [20, 22.4]] as const) se.plain(a0, a1, -1.2, 0.05, PLINTH);
    boards(se, [[0, 3], [7.5, 20], [22.4, L]]);
    s.marks.add(signFace(se, 13.6, 4.1, 1.75, 0.1), 1.5, bigM);
    steelDoor(ne, 21, EDGE, 1.8, 2.15, 0, Math.max(0, gy(-0.6, -D + 21))); steelDoor(ne, 8, EDGE, 1, 2.15, 0, Math.max(0, gy(-0.6, -D + 8)));
    boards(ne, [[0, D]]);

    // ---- the yard's wall, the roof and what stands on it
    const yard = blockWalls(m, f, -6, 0, -0.6, -7);
    for (const w of [yard.front, yard.back, yard.left]) { w.plain(0, w.len, -1.2, 0.2, PLINTH); w.panels(0, w.len, 0.2, YARD, BOARD, 3.6, 0.2); w.done(); w.block(0, w.len, YARD - 0.06, YARD + 0.08, 0, 0.05, EDGE); }
    frameBox(m, f, -5.98, 0, -6.98, -0.62, YARD - 0.1, YARD, DARK);
    m.quad(f.P(0, 0, H - 0.1), f.P(L, 0, H - 0.1), f.P(L, -D, H - 0.1), f.P(0, -D, H - 0.1), ROOF, [0, 1, 0]);
    for (const [u, v, r, h] of [[6.2, -6, 1.3, 0.9], [11, -9, 0.5, 0.6], [18, -14, 1.4, 1], [9, -20, 1, 0.8]]) { frameBox(m, f, u - r, u + r, v - r * 0.8, v + r * 0.8, H - 0.1, H + h, STEEL); frameBox(m, f, u - r * 1.1, u + r * 1.1, v - r * 0.9, v + r * 0.9, H + h, H + h + 0.1, DARK); }
});
