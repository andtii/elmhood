// Brio Lekoseum (OSM r11146049, Västra Storgatan): a long low block, its ground floor of white panels
// with big shapes in bright colours, the floor above red brick between white piers under a grey band,
// the name in letters of every colour and BRIO's red sign; a white square tower on its south-east
// corner with shapes down its face, a pale pyramid roof and a blue ball on top; ivy over the east
// side. See refs.md.
import { Color } from 'three';
import { LocalFrame, frameBox, frustum, glaze, wallFan, works, worksCollider, type CladWall, type GenBuilding, type Side } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PANEL = new Color('#e4e5e1'), BRICK = new Color('#b4664c'), PIER = new Color('#ecebe6'), BAND = new Color('#c4c6c4'), ROOF = new Color('#8b8d8c');
const IVY = new Color('#3e5a2c'), FRAME = new Color('#dfe0dc'), TOWER = new Color('#f1f1ec'), CAP = new Color('#c9cbc8');
const RED = new Color('#cf3a2c'), BLUE = new Color('#2f7fc4'), YELLOW = new Color('#f2c230'), GREEN = new Color('#3b9a52'), BLACK = new Color('#262626');
/** a point in the street before its south front */
const STREET: [number, number] = [-9151, 19046];
/** its south-east corner, where the tower stands */
const CORNER: [number, number] = [-9133.6, 19015];
const EAVE = 7.4, GROUND = 3.6, TOP = 6.6;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE);

/** Along a wall from its east end. */
function fromEast(w: CladWall) {
    const [x0] = w.at(0, 0), [x1] = w.at(w.len, 0);
    return x0 > x1 ? (d: number) => d : (d: number) => w.len - d;
}

export default detail('brio-lekoseum', (s) => {
    const fronts = new Map<Side, CladWall>();
    works(s, {
        eave: EAVE, street: STREET,
        bands: (w, side) => side === 'right'
            ? [{ y0: 0, y1: EAVE, skin: 'render', colour: IVY }]
            : [{ y0: 0, y1: GROUND, skin: 'panels', colour: PANEL, pw: 1.2, ph: 3.6 }, { y0: GROUND, y1: TOP, skin: 'brick', colour: BRICK }, { y0: TOP, y1: EAVE, skin: 'render', colour: BAND }],
        roof: { kind: 'flat', colour: ROOF, fascia: BAND, over: 0.1 },
        open: (w, side) => {
            fronts.set(side, w);
            if (side === 'right') return;
            const a = fromEast(w);
            // the white piers up the brick, every 3.6 m
            for (let d = 1.8; d < w.len - 1; d += 3.6) w.block(a(d) - 0.22, a(d) + 0.22, GROUND, TOP, 0, 0.12, PIER);
            if (side !== 'front') return;
            // the shop window and door some 12 m from the tower, small windows high at the west end
            glaze(w, a(12.5), 0.4, 3.2, 2.5, { frame: FRAME, cols: 3, fw: 0.06, depth: 0.1 });
            w.door(a(9.6), 0, 1.0, 2.2, { colour: RED, casing: FRAME, casingW: 0.06, crown: false });
            for (let d = w.len - 9; d < w.len - 1.5; d += 1.6) glaze(w, a(d), 4.2, 1.1, 1.3, { frame: FRAME, fw: 0.05, depth: 0.08 });
            // shapes on the panels: triangles, a circle, a half disc, an arrow
            const shapes: [number, Color, 'tri' | 'disc' | 'half'][] = [[4.5, RED, 'tri'], [16.5, BLUE, 'tri'], [19, GREEN, 'disc'], [21.5, RED, 'half'], [25, YELLOW, 'tri'], [28, BLUE, 'disc'], [32, RED, 'tri'], [35.5, GREEN, 'tri']];
            for (const [d, col, kind] of shapes) {
                if (d > w.len - 1) continue;
                if (kind === 'disc') wallFan(w, a(d), 1.6, 0.55, 0, Math.PI * 2, 0.03, col, 18);
                else if (kind === 'half') wallFan(w, a(d), 1.1, 0.6, 0, Math.PI, 0.03, col, 12);
                else { const x = a(d); w.m.tri(w.at(x - 0.5, 0.7, 0.03), w.at(x + 0.5, 0.7, 0.03), w.at(x, 1.9, 0.03), col, w.n); }
            }
            // the name, every letter its own colour, and BRIO's sign before it
            const letters = 'Lekoseum', cols = ['#2f7fc4', '#cf3a2c', '#3b9a52', '#f2c230', '#2f7fc4', '#cf3a2c', '#3b9a52', '#e07a2a'];
            [...letters].forEach((ch, i) => s.signs.on(w, a(12 + (letters.length - i) * 1.15), 4.0, 1.25, 2.1, 0.14, { text: ch, fg: cols[i]!, weight: '900' }));
            s.signs.on(w, a(24), 4.6, 1.6, 0.9, 0.14, { text: 'BRIO', fg: '#ffffff', bg: '#c8102e', weight: '800' });
            // a big blue arrow, pointing to the entrance
            const ax = a(27.5);
            w.block(ax - 0.9, ax + 0.4, 5.0, 5.3, 0.03, 0.1, BLUE);
            w.m.tri(w.at(ax + 0.4, 4.75, 0.1), w.at(ax + 0.4, 5.55, 0.1), w.at(ax + 1.0, 5.15, 0.1), BLUE, w.n);
        },
    });

    // the tower on the south-east corner: white, 11 m, shapes down its street face, a pale pyramid
    // roof, a blue ball and a little flag
    const front = fronts.get('front');
    const [nx, , nz] = front ? front.n : [0, 0, 1];
    const ang = Math.atan2(nz, nx) - Math.PI / 2, y0 = s.g.base + (s.ground(0, 0) ?? 0);
    const t = new LocalFrame(CORNER[0] + nx * 0.6, CORNER[1] + nz * 0.6, ang, y0), H = 11, half = 1.9;
    frameBox(s.m, t, -half, half, -half, half, -1.5, H, TOWER);
    frameBox(s.m, t, -half - 0.15, half + 0.15, -half - 0.15, half + 0.15, H, H + 0.25, CAP);
    frustum(s.m, t, 0, 0, 2 * half + 0.3, 0.2, H + 0.25, H + 3.2, CAP);
    frustum(s.m, t, 0, 0, 0.12, 0.45, H + 3.2, H + 3.5, BLUE);
    frustum(s.m, t, 0, 0, 0.45, 0.1, H + 3.5, H + 3.85, BLUE);
    frameBox(s.m, t, -0.02, 0.02, -0.02, 0.02, H + 3.85, H + 4.5, BLACK);
    frameBox(s.m, t, 0.02, 0.4, -0.01, 0.01, H + 4.2, H + 4.45, RED);
    // its face to the street: a red square, a blue diamond, a yellow disc, green, red and black squares, a window high up
    const face = (u0: number, u1: number, y0f: number, y1f: number, c: Color) => frameBox(s.m, t, u0, u1, half, half + 0.04, y0f, y1f, c);
    face(-0.6, 0.6, 8.4, 9.6, RED);
    face(-0.45, 0.45, 6.5, 7.4, BLUE);
    face(-0.7, 0.7, 4.6, 5.9, YELLOW);
    face(-0.45, 0.45, 3.4, 4.2, GREEN);
    face(-0.45, 0.45, 2.5, 3.3, RED);
    face(-0.45, 0.45, 0.4, 2.3, BLACK);
    face(-1.0, -0.2, 9.9, 10.5, new Color('#3a4650'));
});
