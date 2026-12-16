// The 157 and Shoes & Bags row on Handelsplatsen (OSM w508261733): dark grey gables side by side, the
// black 157 box in front of one of them, porches over the entrances and a canopy along the fronts.
// Sources and guesses in refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, bigDoor, downpipe, frameBox, glassEntrance, groundIn, postsAlong, shopCanopy, shopGableRoof, shopPorch, signFace, steelDoor, type GenBuilding, type ShopCanopy } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CANOPY, DOOR, FRAME, PLINTH, SOFFIT, STEEL, TRIM, blockAndCanopies, flip, gableWall, pane, type Gable, type Skin } from '../../retail.ts';

const SKIN: Skin = { panel: new Color('#777573'), ribbed: new Color('#6b6a69') };
const ROOFS = { roof: new Color('#5c5f62'), seam: new Color('#4d5053'), trim: TRIM };
const SIDE = new Color('#777573'), PORCH_GREY = new Color('#6f6e6d'), PORCH_ROOF = new Color('#33363a'), BLACK = new Color('#1c1d1f'), STUB = new Color('#7d8184');

/** u along the front from its north-west corner to its south-east one, v out south-west over the car park. */
const NW: [number, number] = [1602.7, -240.1], SE: [number, number] = [1660.1, -176.3];
const FLOOR = 146.97, FRONT = Math.hypot(SE[0] - NW[0], SE[1] - NW[1]), DEPTH = 38.1, EAVE = 6.6;
const frame = () => new LocalFrame(NW[0], NW[1], Math.atan2(SE[1] - NW[1], SE[0] - NW[0]), FLOOR);

/** The ground falls along the front, so each gable has its own; the eaves run level. */
const GABLES: Gable[] = [
    { a0: 0, a1: 20, peak: 10, eave: EAVE, top: 10, floor: 1.9 },
    { a0: 20, a1: 36, peak: 28, eave: EAVE, top: 9.7, floor: 1.25 },
    { a0: 36, a1: 48, peak: 42, eave: EAVE, top: 9.2, floor: 0.7 },          // behind the 157 box
    { a0: 48, a1: FRONT, peak: 66.8, eave: EAVE, top: 10.9, floor: 0.05 },   // Shoes & Bags
];
const ENTRANCES = [{ u: 10, glass: 5.6, porch: 7.4 }, { u: 28, glass: 5.6, porch: 7.4 }, { u: 44, glass: 6.4, porch: 8 }, { u: 71.2, glass: 5.6, porch: 8.8 }];
const CANOPIES: ShopCanopy[] = GABLES.map((g, i) => {
    const u0 = i ? g.a0 : 1.5, u1 = i === 3 ? FRONT + 2 : g.a1, half = ENTRANCES[i];
    return { u0, u1, v0: 2.1, v1: 5.2, y: g.floor + 3, posts: postsAlong(u0 + 0.25, u1 - 0.25, 5.6, [half.u]) };
});

/** You walk under the canopies: only their posts and roofs are solid, and the building. */
export const collider = (gen: GenBuilding) => blockAndCanopies(gen, frame(), CANOPIES);

export default detail('handelsplats-157', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);

    // ---- the front
    const front = new CladWall(m, f, 0, 0, 1, 0, 0, 1, FRONT);
    for (const [i, e] of ENTRANCES.entries()) glassEntrance(front, e.u, e.glass, GABLES[i].floor + 0.02, 2.8, FRAME, 2);
    for (const [a0, a1] of [[48.8, 53.6], [54.6, 59.8], [61, 66.2], [75.4, 79.6]]) pane(front, (a0 + a1) / 2, 1.05, a1 - a0, 2.1);
    for (const a of [3.6, 16.4]) pane(front, a, 2.9, 3.6, 2.1);
    pane(front, 22.6, 2.25, 3.2, 2.1);
    for (const g of GABLES) gableWall(front, g, SKIN, true);
    front.done();
    for (const a of [20, 48]) downpipe(front, a, 0.3, EAVE - 0.1, TRIM);
    // the black box over 157's entrance, and the board with its hours beside it
    frameBox(m, f, 34.6, 48.1, 0.05, 0.5, 4.2, 9.7, BLACK);
    frameBox(m, f, 36.2, 40.4, 0.02, 0.2, 0.5, 4.2, BLACK);
    frameBox(m, f, 31.5, 34.5, 0.02, 0.16, 1.4, 4.4, BLACK);
    for (const [i, e] of ENTRANCES.entries()) shopPorch(m, f, e.u, e.porch, GABLES[i].floor, { front: i === 2 ? BLACK : PORCH_GREY, roof: PORCH_ROOF, trim: TRIM, soffit: SOFFIT });
    for (const c of CANOPIES) shopCanopy(m, f, c, CANOPY);
    s.marks.add(signFace(front, 42.4, 6.95, 5.2, 0.56), 2.2, ONE57);
    s.marks.add([f.P(44 - 1.2, 5.78, 4.25), f.P(44 + 1.2, 5.78, 4.25)], 0.95, ONE57);
    for (const [i, t] of ['MÅN-FRE', '10:00-19:00', 'LÖR-SÖN', '10:00-17:00'].entries()) s.signs.on(front, 33, 3.6 - i * 0.6, 2.7, 0.5, 0.2, { text: t, fg: '#f2f1ee', weight: '700' });
    s.marks.add(signFace(front, 70, 6.5, 7, 0.14), 2.5, SHOES);

    // ---- the south-east side
    const side = new CladWall(m, f, FRONT, 0, 0, -1, 1, 0, DEPTH);
    side.plain(0, DEPTH, -2, 0.8, PLINTH);
    side.panels(0, DEPTH, 0.8, EAVE, SIDE, 6, 1.1);
    side.done();
    for (const a of [1, 12.5, 25, 37]) downpipe(side, a, 0, EAVE - 0.1, TRIM);

    // ---- the back, seen from Handelsvägen
    const back = new CladWall(m, f, FRONT, -DEPTH, -1, 0, 0, -1, FRONT), b = (u: number) => FRONT - u, by = (u: number) => gy(u, -DEPTH - 0.6);
    for (const u of [81.5, 57, 19 - 2.6, 2]) steelDoor(back, b(u), DOOR, u === 2 ? 1.8 : 1, 2.15, 0, by(u));
    steelDoor(back, b(38.6), DOOR, 1, 2.15, 0, by(38.6));
    for (const u of [53.6, 51, 46.6, 34.4, 32, 18.6]) pane(back, b(u), by(u) + 1.1, 1.1, 1.1);
    bigDoor(back, b(28), by(28), 3.4, 3, DOOR);
    for (const g of GABLES) gableWall(back, flip(g, FRONT, gy((g.a0 + g.a1) / 2, -DEPTH - 0.6)), SKIN, false);
    back.done();
    for (const u of [48, 36, 20]) downpipe(back, b(u), by(u), EAVE, TRIM);
    s.marks.add(signFace(back, b(66.8), 5.4, 2.6, 0.1), 2.6, SQUARE);
    // the little roof over the staff door, and air conditioners
    const y = by(38.6) + 2.5;
    m.quad(f.P(36.9, -DEPTH, y + 0.5), f.P(40.3, -DEPTH, y + 0.5), f.P(40.3, -DEPTH - 2, y), f.P(36.9, -DEPTH - 2, y), PORCH_ROOF, f.N(0, -0.2, 1));
    for (const u of [37, 40.2]) frameBox(m, f, u - 0.06, u + 0.06, -DEPTH - 1.9, -DEPTH - 1.78, by(38.6) - 0.3, y, STUB);
    for (const u of [47.8, 25.4, 20.6, 14.4]) frameBox(m, f, u - 0.45, u + 0.45, -DEPTH - 0.5, -DEPTH - 0.12, by(u) + 0.2, by(u) + 1, STEEL);

    // ---- the north-west side
    const far = new CladWall(m, f, 0, -DEPTH, 0, 1, -1, 0, DEPTH), fy = gy(-0.6, -8);
    steelDoor(far, 4.4, DOOR, 1.8, 2.15, 0, gy(-0.6, -DEPTH + 4.4));
    far.plain(0, DEPTH, -1, fy + 0.6, PLINTH);
    far.metal(0, DEPTH, fy + 0.6, EAVE, SIDE);
    far.done();
    for (const a of [10, 19, 28]) downpipe(far, a, fy - 1, EAVE - 0.1, TRIM);
    frameBox(m, f, -0.6, -0.1, -18, -17, fy + 0.1, fy + 1, STEEL);

    // ---- roofs, with the fans and skylights on them
    for (const [i, g] of GABLES.entries()) shopGableRoof(m, f, g, ROOFS, DEPTH, i === 0, i === GABLES.length - 1);
    for (const [u, v, y0] of [[60, -24, 9.4], [74, -10, 9.2], [33, -20, 7.9], [6, -26, 8.4]] as const) {
        frameBox(m, f, u - 0.7, u + 0.7, v - 0.7, v + 0.7, y0 - 0.4, y0 + 0.9, STUB);
        frameBox(m, f, u - 1, u + 1, v - 1, v + 1, y0 + 0.9, y0 + 1.1, STEEL);
    }
});

type C = CanvasRenderingContext2D;

const ONE57 = { draw: (c: C, w: number, h: number) => {
    c.fillStyle = '#f4f3f0'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${h * 1.1}px "Helvetica Neue", Helvetica, Arial, sans-serif`; c.fillText('157', w * 0.46, h * 0.54, w * 0.84);
    c.beginPath(); c.arc(w * 0.93, h * 0.84, h * 0.06, 0, Math.PI * 2); c.fill();
} };
/** The orange square both signs have, with the name along two of its edges. */
const square = (c: C, x: number, y: number, d: number) => {
    c.fillStyle = '#e8672a'; c.fillRect(x, y, d, d);
    c.fillStyle = '#f3e9e0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${d * 0.2}px Helvetica, Arial, sans-serif`;
    c.fillText('SHOES&', x + d * 0.52, y + d * 0.14, d * 0.86);
    c.save(); c.translate(x + d * 0.87, y + d * 0.6); c.rotate(Math.PI / 2); c.fillText('BAGS', 0, 0, d * 0.6); c.restore();
};
const SHOES = { draw: (c: C, w: number, h: number) => {
    c.fillStyle = '#e8672a'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.5}px Futura, "Century Gothic", Helvetica, Arial, sans-serif`;
    c.fillText('SHOES', 0, h * 0.27, w * 0.6); c.fillText('&BAGS', 0, h * 0.77, w * 0.62);
    square(c, w * 0.655, h * 0.04, h * 0.92);
} };
const SQUARE = { draw: (c: C, w: number) => square(c, 0, 0, w) };
