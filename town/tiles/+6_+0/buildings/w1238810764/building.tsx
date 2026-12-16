// The padel hall on Handelsplatsen (House of Padel, OSM w1238810764): a light grey panel hall under a
// low dark roof, its black entrance between the two outdoor courts (which are in tile.tsx).
// Sources and guesses in refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, downpipe, frameBox, groundIn, signFace, steelDoor } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { DARK, DOOR, FRAME, PLINTH, STEEL } from '../../retail.ts';

const LIGHT = new Color('#b3b7ba'), GABLE = new Color('#a9adb0'), ROOF = new Color('#3f4245'), EDGE = new Color('#35383b'), PIPE = new Color('#8f969b'), BLACK = new Color('#1e2022');

/** u along the front from its north-west corner to its south-east one, v out over the courts. */
const NW: [number, number] = [1673.8, -180.7], SE: [number, number] = [1708.5, -142.8];
const FLOOR = 147.02, L = Math.hypot(SE[0] - NW[0], SE[1] - NW[1]), D = 22.9, EAVE = 7.1, TOP = 9.2;

export default detail('house-of-padel', (s) => {
    const { m } = s, f = new LocalFrame(NW[0], NW[1], Math.atan2(SE[1] - NW[1], SE[0] - NW[0]), FLOOR), gy = groundIn(s, f, FLOOR);
    const wall = (w: CladWall, len: number, c: Color) => { w.plain(0, len, -1.5, 0.3, PLINTH); w.panels(0, len, 0.3, EAVE, c, 5.6, 1.15); w.done(); };

    // ---- the front, with its black entrance
    const front = new CladWall(m, f, 0, 0, 1, 0, 0, 1, L);
    front.door(29.6, 0.02, 2, 2.3, { colour: FRAME, casing: BLACK, casingW: 0.06, double: true, glazed: 0.9, sash: FRAME, crown: false });
    steelDoor(front, 5.4, DOOR, 1, 2.15, 0, gy(5.4, 0.6));
    wall(front, L, LIGHT);
    front.block(24.8, 28.5, 0, 3.4, 0, 0.25, BLACK); front.block(30.7, 32, 0, 3.4, 0, 0.25, BLACK); front.block(28.5, 30.7, 2.4, 3.4, 0, 0.25, BLACK);
    s.marks.add(signFace(front, 3.6, 3.4, 3.2, 0.06), 3.2, RING);

    // ---- the other sides
    const se = new CladWall(m, f, L, 0, 0, -1, 1, 0, D), nw = new CladWall(m, f, 0, -D, 0, 1, -1, 0, D), back = new CladWall(m, f, L, -D, -1, 0, 0, -1, L);
    steelDoor(back, 12.4, DOOR, 1, 2.15, 0, gy(L - 12.4, -D - 0.6)); steelDoor(back, L - 6.6, DOOR, 1, 2.15, 0, gy(6.6, -D - 0.6)); steelDoor(nw, 6, DOOR, 1, 2.15, 0, gy(-0.6, -D + 6));
    wall(se, D, GABLE); wall(nw, D, GABLE); wall(back, L, LIGHT);
    for (const w of [se, nw]) w.tri([0, EAVE], [D, EAVE], [D / 2, TOP], GABLE);
    for (const a of [0.3, L / 3, (L * 2) / 3, L - 0.3]) { downpipe(back, a, 0, EAVE - 0.1, PIPE); downpipe(front, a, 0, EAVE - 0.1, PIPE); }

    // ---- the roof
    const o = 0.35, k = (TOP - EAVE) / (D / 2), mid = -D / 2;
    for (const d of [1, -1] as const) {
        const ve = d > 0 ? o : -D - o, ye = EAVE + 0.14 - o * k, yr = TOP + 0.14;
        m.quad(f.P(-o, mid, yr), f.P(L + o, mid, yr), f.P(L + o, ve, ye), f.P(-o, ve, ye), ROOF, f.N(0, d * k, 1));
        for (const [u, n] of [[-o, -1], [L + o, 1]] as const) m.quad(f.P(u, mid, yr + 0.03), f.P(u, ve, ye + 0.03), f.P(u, ve, ye - 0.36), f.P(u, mid, yr - 0.36), EDGE, f.N(n, 0, 0));
        frameBox(m, f, -o, L + o, Math.min(ve, ve + d * 0.12), Math.max(ve, ve + d * 0.12), ye - 0.4, ye + 0.02, EDGE);
        m.quad(f.P(-o, ve, ye - 0.1), f.P(L + o, ve, ye - 0.1), f.P(L + o, ve - d * o, ye - 0.1), f.P(-o, ve - d * o, ye - 0.1), EDGE, [0, -1, 0]);
    }
    frameBox(m, f, 4, 7.4, -17, -14.8, EAVE + 0.6, TOP + 0.3, STEEL);
    frameBox(m, f, 3.8, 7.6, -17.2, -14.6, TOP + 0.3, TOP + 0.42, DARK);
});

/** The round sign by the corner. */
const RING = { draw: (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.strokeStyle = '#6f6350'; c.lineWidth = w * 0.07; c.beginPath(); c.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#f2f1ee'; c.fillRect(0, h * 0.36, w, h * 0.3);
    c.fillStyle = '#4a4640'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.3}px Helvetica, Arial, sans-serif`; c.fillText('WAP', w / 2, h * 0.52);
} };
