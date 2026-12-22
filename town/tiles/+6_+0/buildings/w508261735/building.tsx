// Handelsvägen 6 on Handelsplatsen (OSM w508261735), where Återbruket and Bokmys are: a long low red
// hall under a light metal roof, its shops along the south-east front behind a canopy, a low shed at
// its north-east end. Sources and guesses in refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, bigDoor, downpipe, frameBox, glassEntrance, glaze, groundIn, postsAlong, shopCanopy, signFace, steelDoor, type GenBuilding, type MeshBuilder, type ShopCanopy } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CANOPY as CANOPY_COLOURS, DARK, DOOR, FRAME, PLINTH, STEEL, TRIM, blockAndCanopies, pane } from '../../retail.ts';

const RED = new Color('#93302a'), RIBBED = new Color('#8c2e28'), WHITE = new Color('#e4e3df'), ROOF = new Color('#b4b8ba'), SEAM = new Color('#999da0'), GREY = new Color('#6b7075');

/** u along the front from its south-west corner to its north-east one, v out over the car park. */
const SW: [number, number] = [1529.4, -195.7], NE: [number, number] = [1595.8, -234.4];
const FLOOR = 147.17, L = Math.hypot(NE[0] - SW[0], NE[1] - SW[1]), D = 19.2, EAVE = 4.3, TOP = 7.5;
const frame = () => new LocalFrame(SW[0], SW[1], Math.atan2(NE[1] - SW[1], NE[0] - SW[0]), FLOOR);
const DOORS = [4.6, 28.5, 52.5];
const CANOPY: ShopCanopy = { u0: -1, u1: L, v0: 2.6, v1: 5.4, y: 2.95, posts: postsAlong(-0.75, L - 0.25, 6, DOORS) };

/** You walk under the canopy: only its posts and roof are solid, and the building. */
export const collider = (gen: GenBuilding) => blockAndCanopies(gen, frame(), [CANOPY]);

/** One slope of the roof, standing seams and all. */
function slope(m: MeshBuilder, f: LocalFrame, d: 1 | -1) {
    const o = 0.5, k = (TOP - EAVE) / (D / 2), mid = -D / 2, ve = d > 0 ? o : -D - o, ye = EAVE + 0.14 - o * k, yr = TOP + 0.14;
    m.quad(f.P(-o, mid, yr), f.P(L + o, mid, yr), f.P(L + o, ve, ye), f.P(-o, ve, ye), ROOF, f.N(0, d * k, 1));
    for (let u = 0; u <= L; u += 1.2) m.quad(f.P(u, mid, yr + 0.04), f.P(u, ve, ye + 0.04), f.P(u, ve, ye), f.P(u, mid, yr), SEAM, f.N(1, 0, 0.2));
    for (const [u, n] of [[-o, -1], [L + o, 1]] as const) m.quad(f.P(u, mid, yr + 0.03), f.P(u, ve, ye + 0.03), f.P(u, ve, ye - 0.34), f.P(u, mid, yr - 0.34), TRIM, f.N(n, 0, 0));
    frameBox(m, f, -o, L + o, Math.min(ve, ve + d * 0.14), Math.max(ve, ve + d * 0.14), ye - 0.16, ye + 0.02, TRIM);
    m.quad(f.P(-o, ve, ye - 0.1), f.P(L + o, ve, ye - 0.1), f.P(L + o, ve - d * o, ye - 0.1), f.P(-o, ve - d * o, ye - 0.1), TRIM, [0, -1, 0]);
}

export default detail('handelsvagen-6', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);

    // ---- the front: glass where the shops are, ribbed red between them, a white band under the eave
    const front = new CladWall(m, f, 0, 0, 1, 0, 0, 1, L);
    const glass = (a0: number, a1: number) => glaze(front, (a0 + a1) / 2, 0.5, a1 - a0, 2.3, { frame: FRAME, cols: Math.round((a1 - a0) / 1.4), rows: 1, fw: 0.08, depth: 0.14 });
    for (const a of DOORS) glassEntrance(front, a, a === 4.6 ? 6.6 : 6.4, Math.max(0, gy(a, 0.6)) + 0.02, 2.75, FRAME, 2);
    glass(19, 24.6); glass(33.6, 37.6); glass(44, 48.6);
    steelDoor(front, 10.2, DOOR, 1, 2.15, 0, gy(10.2, 0.6));
    for (const a of [13.8, 15.6, 17.2]) pane(front, a, 1.1, 0.9, 0.9);
    front.plain(0, L, -2.2, 0.5, PLINTH);
    front.metal(0, L, 0.5, 2.9, RIBBED);
    for (const [a0, a1, c] of [[0, 9, WHITE], [9, 24.8, RED], [24.8, 38, WHITE], [38, 48.2, RED], [48.2, 57, WHITE], [57, L, RED]] as const) front.panels(a0, a1, 2.9, EAVE, c, 6, 1.4);
    front.done();
    shopCanopy(m, f, CANOPY, CANOPY_COLOURS);
    // the tall steel frames where the canopy opens up before an entrance
    for (const a of DOORS) for (const v of [CANOPY.v0 + 0.3, CANOPY.v1 - 0.3]) {
        for (const d of [-2.8, 2.8]) frameBox(m, f, a + d - 0.08, a + d + 0.08, v - 0.08, v + 0.08, 3.2, 4.7, GREY);
        frameBox(m, f, a - 3.4, a + 3.4, v - 0.08, v + 0.08, 4.55, 4.75, GREY);
    }
    s.marks.add(signFace(front, 34.6, 3.15, 3.6, 0.75), 1.15, REUSE);
    frameBox(m, f, 32.7, 36.5, 0.53, 0.72, 3.1, 4.35, WHITE);

    // ---- the south-west gable, towards Handelsvägen
    const gable = new CladWall(m, f, 0, -D, 0, 1, -1, 0, D);
    glaze(gable, D - 3.2, 0.4, 5.8, 2.4, { frame: FRAME, cols: 4, rows: 1, fw: 0.08, depth: 0.14 });
    pane(gable, 2.4, 1.1, 0.9, 1.2);
    gable.plain(0, D, -2.2, 0.4, PLINTH);
    gable.metal(0, D, 0.4, 2.9, RIBBED);
    gable.panels(0, 8.5, 2.9, EAVE, RED, 6, 1.4); gable.panels(8.5, D, 2.9, 3.6, WHITE, 6, 0.7); gable.panels(8.5, D, 3.6, EAVE, RED, 6, 0.7);
    gable.done();
    gable.tri([0, EAVE], [D, EAVE], [D / 2, TOP], RED);

    // ---- the north-east gable over the shed
    const end = new CladWall(m, f, L, 0, 0, -1, 1, 0, D);
    end.plain(0, D, -2.2, 0.6, PLINTH); end.panels(0, D, 0.6, EAVE, RED, 6, 1.1);
    end.done();
    end.tri([0, EAVE], [D, EAVE], [D / 2, TOP], RED);

    // ---- the back
    const back = new CladWall(m, f, L, -D, -1, 0, 0, -1, L), b = (u: number) => L - u, by = (u: number) => gy(u, -D - 0.6);
    for (const u of [3.4, 6.2, 17.5, 37.5, 70.5]) steelDoor(back, b(u), DOOR, 1, 2.15, 0, by(u));
    bigDoor(back, b(61), by(61), 2.6, 2.6, DOOR);
    for (const u of [57.4, 55, 51.6]) pane(back, b(u), by(u) + 1.1, 1.1, 1);
    const foot = by(L / 2) + 0.45;
    back.plain(0, L, -1.5, foot, PLINTH);
    back.metal(0, L, foot, EAVE, RIBBED);
    back.done();
    for (const u of [0.6, 11, 22, 33, 44, 55.6, 66, 76]) downpipe(back, b(u), by(u) - 0.2, EAVE - 0.2, TRIM);
    for (const u of [8.4, 28.6, 40]) back.block(b(u) - 0.5, b(u) + 0.5, 2.4, 3.2, 0, 0.12, STEEL);

    // ---- the low shed at the end
    const U1 = 88.7, V0 = -7.45, y0 = by(U1) - 1, y1 = by(U1 - 4) + 3.1;
    const shed: [CladWall, number][] = [[new CladWall(m, f, L, V0, 1, 0, 0, 1, U1 - L), U1 - L], [new CladWall(m, f, U1, V0, 0, -1, 1, 0, D + V0), D + V0], [new CladWall(m, f, U1, -D, -1, 0, 0, -1, U1 - L), U1 - L]];
    steelDoor(shed[2][0], 3.4, DOOR, 1.8, 2.15, 0, by(U1 - 3.4));
    for (const [w, len] of shed) { w.plain(0, len, y0 - 1, by(U1) + 0.1, PLINTH); w.metal(0, len, by(U1) + 0.1, y1, RIBBED); w.done(); }
    m.quad(f.P(L, V0 + 0.3, y1 + 0.5), f.P(U1 + 0.3, V0 + 0.3, y1 + 0.1), f.P(U1 + 0.3, -D - 0.3, y1 + 0.1), f.P(L, -D - 0.3, y1 + 0.5), ROOF, f.N(0.04, 0, 1));
    for (const [a, c, d, e, n] of [[L, V0 + 0.3, U1 + 0.3, V0 + 0.3, 1], [L, -D - 0.3, U1 + 0.3, -D - 0.3, -1]] as const) m.quad(f.P(a, c, y1 + 0.52), f.P(d, e, y1 + 0.12), f.P(d, e, y1 - 0.1), f.P(a, c, y1 - 0.1), TRIM, f.N(0, n, 0));
    frameBox(m, f, U1 + 0.24, U1 + 0.3, -D - 0.3, V0 + 0.3, y1 - 0.1, y1 + 0.13, TRIM);

    // ---- the roof, its skylights and fans
    slope(m, f, 1); slope(m, f, -1);
    frameBox(m, f, -0.5, L + 0.5, -D / 2 - 0.25, -D / 2 + 0.25, TOP + 0.1, TOP + 0.2, SEAM);
    for (const [u, v] of [[16, -5], [21.5, -5], [44, -5], [66, -5], [34, -14]] as const) {
        const y = EAVE + 0.14 + (Math.min(-v, D + v) * (TOP - EAVE)) / (D / 2);
        frameBox(m, f, u - 1.4, u + 1.4, v - 0.6, v + 0.6, y - 0.3, y + 0.32, TRIM); frameBox(m, f, u - 1.3, u + 1.3, v - 0.5, v + 0.5, y + 0.32, y + 0.36, DARK);
    }
    for (const [u, r] of [[10, 0.9], [4.6, 0.5]] as const) { frameBox(m, f, u - r, u + r, -12 - r, -12 + r, TOP - 1.2, TOP + 0.4, STEEL); frameBox(m, f, u - r * 1.3, u + r * 1.3, -12 - r * 1.3, -12 + r * 1.3, TOP + 0.4, TOP + 0.6, GREY); }
});

/** Återbruket's white board: its name, and the green arrows. */
const REUSE = { bg: '#f4f4f1', draw: (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.strokeStyle = '#3f8f4f'; c.lineWidth = h * 0.1; c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; c.beginPath(); c.arc(w * 0.5, h * 0.34, h * 0.21, a + 0.25, a + 1.75); c.stroke(); }
    c.fillStyle = '#2f3a33'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.27}px Helvetica, Arial, sans-serif`; c.fillText('ÅTERBRUKET', w / 2, h * 0.8, w * 0.88);
} };
