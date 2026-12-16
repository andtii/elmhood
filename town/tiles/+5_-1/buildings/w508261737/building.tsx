// Sibylla, Handelsvägen 24 (OSM w508261737): the grill by the roundabout. Dark stained boards, a
// glass corner towards the car park, red walls at the doors, a low grey roof with the red letters.
// Sources and guesses in refs.md.
import { Color } from 'three';
import { LocalFrame, blockWalls, frameBox, glassRow, groundIn, signFace, steelDoor, type V3 } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { burgerPoster, sibylla } from '../../marks.ts';

const DARK = new Color('#2b2e31'), FRAME = new Color('#3a3f44'), PLINTH = new Color('#a9a7a1'), STEEL = new Color('#9aa0a3'), TRIM = new Color('#dcdcd8');
const BOARDS = new Color('#63554b'), RED = new Color('#c9252c'), ROOF = new Color('#aeb2b4'), FASCIA = new Color('#33312f'), SOFFIT = new Color('#8d8880'), STRIP = new Color('#d2232a'), HATCH = new Color('#23282c');

/** u along the car park side from its north-east corner westwards, v out over the car park. */
const NE: [number, number] = [1336.9, 202], NW: [number, number] = [1313.9, 197.4];
const FLOOR = 145.47, L = Math.hypot(NW[0] - NE[0], NW[1] - NE[1]), D = 10.9, EAVE = 3.35, RIDGE = 4.5;

export default detail('sibylla', (s) => {
    const { m } = s, f = new LocalFrame(NE[0], NE[1], Math.atan2(NW[1] - NE[1], NW[0] - NE[0]), FLOOR), gy = groundIn(s, f, FLOOR);
    const { front, right: west, back: south, left: east } = blockWalls(m, f, 0, L, 0, -D);

    // ---- towards the car park: glass from the corner, the door, then boards with a poster
    glassRow(front, 0.25, 7.5, 0.35, 2.85, TRIM, 1.8);
    front.door(8.6, 0.06, 1.4, 2.5, { colour: TRIM, casing: TRIM, casingW: 0.08, double: false, glazed: 0.9, sash: TRIM, crown: false });
    s.marks.add(signFace(front, 18.5, 1.35, 3.4), 1.6, burgerPoster);
    front.panels(9.7, L, 0.25, EAVE, BOARDS, 4.5, 0.17); front.plain(0, 9.7, 0.25, EAVE, FASCIA);

    // ---- the east end: glass and the red entrance
    glassRow(east, 6.3, D - 0.2, 0.35, 2.85, TRIM, 1.5);
    east.door(3.6, 0.06, 1.8, 2.4, { colour: FRAME, casing: TRIM, casingW: 0.08, double: true, glazed: 0.9, sash: FRAME, crown: false });
    east.panels(0, 6.1, 0.25, EAVE, RED, 2, 1.55); east.plain(6.1, D, 0.25, EAVE, FASCIA);

    // ---- the drive-in side
    glassRow(south, 14.8, L - 0.25, 0.35, 2.85, TRIM, 1.8);
    glassRow(south, 11.7, 13.9, 1.1, 2.4, HATCH, 1.1);
    s.marks.add(signFace(south, 4.5, 1.35, 3.4), 1.6, burgerPoster);
    steelDoor(south, 8.6, HATCH, 1, 2.15, 0, gy(L - 8.6, -D - 0.6));
    south.panels(0, 11, 0.25, EAVE, BOARDS, 4.5, 0.17); south.panels(11, 14.6, 0.25, EAVE, RED, 2, 1.55); south.plain(14.6, L, 0.25, EAVE, FASCIA);

    // ---- the west end
    steelDoor(west, 2.2, HATCH, 1.8, 2.15, 0, gy(L + 0.6, -2.2));
    west.panels(0, D, 0.25, EAVE, BOARDS, 4.5, 0.17);
    for (const w of [front, east, south, west]) { w.plain(0, w.len, -1.2, 0.25, PLINTH); w.done(); }

    // ---- the low hipped roof, its dark edge
    const o = 0.7, y0 = EAVE + 0.3, in_ = D / 2 + o, mid = -D / 2;
    const c: V3[] = [f.P(-o, o, y0), f.P(L + o, o, y0), f.P(L + o, -D - o, y0), f.P(-o, -D - o, y0)], r0 = f.P(in_ - o, mid, RIDGE), r1 = f.P(L - in_ + o, mid, RIDGE);
    m.quad(c[0], c[1], r1, r0, ROOF, f.N(0, 0.2, 1)); m.quad(c[2], c[3], r0, r1, ROOF, f.N(0, -0.2, 1));
    m.tri(c[1], c[2], r1, ROOF, f.N(0.2, 0, 1)); m.tri(c[3], c[0], r0, ROOF, f.N(-0.2, 0, 1));
    for (const [u0, u1, v0, v1] of [[-o, L + o, o - 0.08, o], [-o, L + o, -D - o, -D - o + 0.08], [-o, -o + 0.08, -D - o, o], [L + o - 0.08, L + o, -D - o, o]]) frameBox(m, f, u0, u1, v0, v1, EAVE - 0.05, y0 + 0.04, FASCIA);
    m.quad(c[0], c[1], c[2], c[3], SOFFIT, [0, -1, 0]);

    // ---- the kitchen's hood, and the red letters over the eaves on their rail
    frameBox(m, f, 19, 21.4, -6, -4.2, EAVE, 5.1, STEEL); frameBox(m, f, 18.8, 21.6, -6.2, -4, 5.1, 5.3, DARK); frameBox(m, f, 19, 21.4, -6, -4.2, 5.3, 5.55, STEEL);
    const rail = (u0: number, u1: number, v0: number, v1: number) => frameBox(m, f, u0, u1, v0, v1, y0 + 0.32, y0 + 0.46, STRIP);
    rail(1.2, 5.6, 0.5, 0.56); rail(8.6, 13.6, 0.5, 0.56); rail(-0.6, -0.54, -9.6, -7.2); rail(-0.6, -0.54, -4, -1.6);
    for (const u of [1.6, 5.2, 9, 13.2]) frameBox(m, f, u - 0.03, u + 0.03, 0.48, 0.54, y0, y0 + 0.4, STEEL);
    s.marks.add([f.P(5.7, 0.62, y0 + 0.05), f.P(8.5, 0.62, y0 + 0.05)], 0.85, sibylla);
    s.marks.add([f.P(-0.66, -7.1, y0 + 0.05), f.P(-0.66, -4.1, y0 + 0.05)], 0.85, sibylla);
});
