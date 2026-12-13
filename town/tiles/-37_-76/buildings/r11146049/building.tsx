// Brio Lekoseum (OSM r11146049, Västra Storgatan): a long low block, its ground floor of white panels
// with big shapes in bright colours, the floor above red brick between white piers under a grey band,
// the name in letters of every colour and BRIO's red sign; a white square tower on its south-east
// corner with shapes down its face, a pale pyramid roof and a blue ball on top; ivy over the east
// side. See refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, frameBox, frustum, glaze, midOf, wallFan, works, worksCollider, type GenBuilding, type Side } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PANEL = new Color('#e4e5e1'), BRICK = new Color('#b4664c'), PIER = new Color('#ecebe6'), BAND = new Color('#c4c6c4'), ROOF = new Color('#8b8d8c');
const IVY = new Color('#3e5a2c'), FRAME = new Color('#dfe0dc'), TOWER = new Color('#f1f1ec'), CAP = new Color('#c9cbc8');
const RED = new Color('#cf3a2c'), BLUE = new Color('#2f7fc4'), YELLOW = new Color('#f2c230'), GREEN = new Color('#3b9a52'), BLACK = new Color('#262626');
/** a point in the street before its south front */
const STREET: [number, number] = [-9151, 19046];
/** its south-east corner, where the tower stands */
const CORNER: [number, number] = [-9133.6, 19015];
const EAVE = 7.4, GROUND = 3.6, TOP = 6.6;
/** the south front's outward normal (its footprint edge from the tower's corner to the west end) */
const OUT: [number, number] = [-0.467, 0.884];
/** the tower: 3.8 m square, its middle 0.6 m out from the corner, 11 m high */
const T_HALF = 1.9, T_H = 11;
const towerFrame = (y: number) => new LocalFrame(CORNER[0] + OUT[0] * 0.6, CORNER[1] + OUT[1] * 0.6, Math.atan2(OUT[1], OUT[0]) - Math.PI / 2, y);
/** the white piers up the brick, every 3.6 m from the east end (d); none behind the name, the sign and the arrow */
const PIERS = (len: number) => { const out: number[] = []; for (let d = 1.8; d < len - 1; d += 3.6) out.push(d); return out; };
const BARE: [number, number][] = [[12.2, 22.1], [23, 25], [26.3, 28.8]];

/** The block to the top of its band, and the tower, which stands out from the footprint. */
export function collider(g: GenBuilding) {
    const a = worksCollider(g, EAVE), m = new MeshBuilder();
    frameBox(m, towerFrame(g.base), -T_HALF, T_HALF, -T_HALF, T_HALF, -2, T_H + 3, new Color(0, 0, 0));
    const b = m.trimesh(), n = a.vertices.length / 3;
    const vertices = new Float32Array(a.vertices.length + b.vertices.length);
    vertices.set(a.vertices); vertices.set(b.vertices, a.vertices.length);
    const indices = new Uint32Array(a.indices.length + b.indices.length);
    indices.set(a.indices); indices.set(b.indices.map((i) => i + n), a.indices.length);
    return { vertices, indices };
}

/** Along a wall from its east end. */
function fromEast(w: CladWall) {
    const [x0] = w.at(0, 0), [x1] = w.at(w.len, 0);
    return x0 > x1 ? (d: number) => d : (d: number) => w.len - d;
}

export default detail('brio-lekoseum', (s) => {
    const fronts = new Map<Side, CladWall>();
    /** the east side, under ivy: a side wall east of the middle */
    const ivy = (w: CladWall, side: Side) => side !== 'front' && side !== 'back' && midOf(w)[0] > s.g.obb.cx;
    works(s, {
        eave: EAVE, street: STREET,
        bands: (w, side) => ivy(w, side)
            ? [{ y0: 0, y1: EAVE, skin: 'render', colour: IVY }]
            : [{ y0: 0, y1: GROUND, skin: 'panels', colour: PANEL, pw: 1.2, ph: 3.6 }, { y0: GROUND, y1: TOP, skin: 'brick', colour: BRICK }, { y0: TOP, y1: EAVE, skin: 'render', colour: BAND }],
        roof: { kind: 'flat', colour: ROOF, fascia: BAND, over: 0.1 },
        open: (w, side) => {
            fronts.set(side, w);
            if (ivy(w, side)) return;
            const a = fromEast(w);
            // the white piers up the brick, every 3.6 m (on the front none behind the name, the sign and the arrow)
            for (const d of PIERS(w.len)) if (side !== 'front' || !BARE.some(([d0, d1]) => d > d0 && d < d1)) w.block(a(d) - 0.22, a(d) + 0.22, GROUND, TOP, 0, 0.12, PIER);
            if (side !== 'front') return;
            // the shop window and door some 12 m from the tower, small windows high at the west end
            glaze(w, a(12.5), 0.4, 3.2, 2.5, { frame: FRAME, cols: 3, fw: 0.06, depth: 0.1 });
            w.door(a(9.6), 0, 1.0, 2.2, { colour: RED, casing: FRAME, casingW: 0.06, crown: false });
            // two in each bay between the piers in the last 9 m
            const piers = PIERS(w.len);
            for (let k = 0; k + 1 < piers.length; k++) {
                const mid = (piers[k]! + piers[k + 1]!) / 2;
                if (mid < w.len - 9) continue;
                for (const o of [-0.75, 0.75]) glaze(w, a(mid + o), 4.2, 1.1, 1.3, { frame: FRAME, fw: 0.05, depth: 0.08 });
            }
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
            // a big blue arrow, pointing west as in the photo
            const ax = a(27.5);
            w.block(ax - 0.4, ax + 0.9, 5.0, 5.3, 0.03, 0.1, BLUE);
            w.m.tri(w.at(ax - 0.4, 5.55, 0.1), w.at(ax - 0.4, 4.75, 0.1), w.at(ax - 1.0, 5.15, 0.1), BLUE, w.n);
        },
    });

    // the tower on the south-east corner: white, 11 m, shapes down its street face, a pale pyramid
    // roof, a blue ball and a little flag
    const t = towerFrame(s.g.base), H = T_H, half = T_HALF;
    frameBox(s.m, t, -half, half, -half, half, -1.5, H, TOWER);
    frameBox(s.m, t, -half - 0.15, half + 0.15, -half - 0.15, half + 0.15, H, H + 0.25, CAP);
    frustum(s.m, t, 0, 0, 2 * half + 0.3, 0.2, H + 0.25, H + 3.2, CAP);
    frustum(s.m, t, 0, 0, 0.12, 0.45, H + 3.2, H + 3.5, BLUE);
    frustum(s.m, t, 0, 0, 0.45, 0.1, H + 3.5, H + 3.85, BLUE);
    frameBox(s.m, t, -0.02, 0.02, -0.02, 0.02, H + 3.85, H + 4.5, BLACK);
    frameBox(s.m, t, 0.02, 0.4, -0.01, 0.01, H + 4.2, H + 4.45, RED);
    // its face to the street (+v): a red square, a blue diamond, a yellow disc, green, red and black squares, a window high up
    const face = new CladWall(s.m, t, -half, half, 1, 0, 0, 1, 2 * half), mid = half;
    const sq = (w0: number, y0: number, y1: number, c: Color) => face.block(mid - w0, mid + w0, y0, y1, 0, 0.04, c);
    sq(0.6, 8.4, 9.6, RED);
    const dy = 6.95, r = 0.5;
    face.m.quad(face.at(mid, dy - r, 0.04), face.at(mid + r, dy, 0.04), face.at(mid, dy + r, 0.04), face.at(mid - r, dy, 0.04), BLUE, face.n);
    wallFan(face, mid, 5.25, 0.68, 0, Math.PI * 2, 0.04, YELLOW, 20);
    sq(0.45, 3.4, 4.2, GREEN);
    sq(0.45, 2.5, 3.3, RED);
    sq(0.45, 0.4, 2.3, BLACK);
    face.block(mid - 1.0, mid - 0.2, 9.9, 10.5, 0, 0.04, new Color('#3a4650'));
});
