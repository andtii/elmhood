// Lidl, Handelsvägen 22 (OSM w1238810756): a white and grey hall under one long slope of roof, its
// glass front to the south under a canopy that goes round the corner, with the blue Lidl cube on it.
// Sources and guesses in refs.md.
import { Color } from 'three';
import {
    LocalFrame, bigDoor, blockWalls, downpipe, frameBox, glassEntrance, glassRow, glaze, groundIn, signFace, solidBoxes, steelDoor, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { lidl, lidlPoster } from '../../marks.ts';

const DARK = new Color('#2b2e31'), DOOR = new Color('#565d63'), FRAME = new Color('#3a3f44'), PLINTH = new Color('#a9a7a1'), STEEL = new Color('#9aa0a3');
const WHITE = new Color('#e3e2dc'), GREY = new Color('#aeb4bb'), EDGE = new Color('#4b5157'), ROOF = new Color('#8f959a'), SLAB = new Color('#d4d6d7'), SOFFIT = new Color('#c3c6c8'), POST = new Color('#6d7378'), BLUE = new Color('#0050aa'), JOINT = new Color('#3c4146'), SILL = new Color('#8a8e8f');

/** u along the front from the south-west corner eastwards, v out to the south. */
const SW: [number, number] = [1297.3, 119], SE: [number, number] = [1331.5, 124.6];
const FLOOR = 145.80, L = Math.hypot(SE[0] - SW[0], SE[1] - SW[1]);
const frame = () => new LocalFrame(SW[0], SW[1], Math.atan2(SE[1] - SW[1], SE[0] - SW[0]), FLOOR);
/** The hall: its front set back under the canopy, its back; the low part along the east side; the loading dock; the pier at the front's west end. */
const HU = 31.6, FRONT = -4, BACK = -67.8, LOW0 = -20.5, LOW1 = -37.8, DOCK = -76.9, DU = 22.2, PIER = 2.4;
/** The eaves on the west side and on the higher east side, the white wall's top, the canopy's underside and top. */
const WEST = 6.4, EAST = 7.6, SPLIT = 4.05, C0 = 3.85, C1 = 4.4;
const POSTS = [[7.4, -0.4], [12.8, -0.4], [18.2, -0.4], [23.6, -0.4], [29, -0.4], [L - 0.4, -0.4], [L - 0.4, -7], [L - 0.4, -13.6]] as const;

/** You walk in under the canopy: only the walls, its posts and its roof are solid. */
export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [
    [0, HU, BACK, FRONT, -2, EAST], [HU, L, LOW1, LOW0, -2, C1], [DU, HU, DOCK, BACK, -2, 4.6], [0, PIER, FRONT, 0, -2, C1],
    [PIER, L, FRONT, 0, C0, C1], [HU, L, LOW0, FRONT, C0, C1], ...POSTS.map(([u, v]) => [u - 0.09, u + 0.09, v - 0.09, v + 0.09, -1, C0] as const),
]);

export default detail('lidl', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const hall = blockWalls(m, f, 0, HU, FRONT, BACK);

    // ---- the west side, along Handelsvägen: strip windows over the white wall, two posters
    const w = hall.left, wy = (a: number) => gy(-0.6, BACK + a);
    for (const [a0, a1] of [[5.8, 10.2], [11, 15.5], [16.1, 20.7], [21.3, 26], [26.6, 31.1], [31.8, 36.3], [37, 41.8], [42.5, 47]]) glaze(w, (a0 + a1) / 2, SPLIT + 0.08, a1 - a0, 0.95, { frame: FRAME, cols: 4, fw: 0.06 });
    steelDoor(w, 2.5, DOOR, 1, 2.15, 0, wy(2.5)); steelDoor(w, 39.2, DOOR, 1, 2.15, 0, wy(39.2));
    for (const a of [8.1, 23.7]) s.marks.add(signFace(w, a, 1.2, 4.6), 2.2, lidlPoster);
    for (const a of [0.2, 15.8, 31.5, 47.4, 60]) w.block(a - 0.06, a + 0.06, 0, WEST, 0, 0.07, JOINT);

    // ---- the east side: the low white part with the disc, then the wall towards the dock
    const e = hall.right, ea = (v: number) => FRONT - v, ey = (v: number) => gy(HU + 0.6, v);
    const low = blockWalls(m, f, HU, L, LOW0, LOW1);
    s.marks.add(signFace(low.right, 2.2, 1.55, 2, 0.1), 2, lidl);
    s.marks.add(signFace(low.right, 7.6, 1.1, 4.4), 2.1, lidlPoster);
    steelDoor(low.right, 11.2, DOOR, 1, 2.15, 0, gy(L + 0.6, LOW0 - 11.2));
    glaze(low.right, 14.2, 2.1, 2.6, 0.75, { frame: FRAME, cols: 2, fw: 0.06 });
    glaze(low.back, 1.5, 2.1, 1.5, 0.75, { frame: FRAME, fw: 0.06 });
    for (const x of [low.front, low.right, low.back]) { x.plain(0, x.len, -1.5, 0.35, PLINTH); x.plain(0, x.len, 0.35, C1, WHITE); x.done(); x.block(0, x.len, C1 - 0.12, C1 + 0.06, 0, 0.06, EDGE); }
    frameBox(m, f, HU, L, LOW1, LOW0, C1 - 0.1, C1, ROOF);
    steelDoor(e, ea(-62), DOOR, 1.8, 2.15, 0, ey(-62));
    s.marks.add(signFace(e, ea(-46), 1.3, 4.4), 2.1, lidlPoster);
    for (const a of [ea(-17.5), ea(-19.6)]) e.block(a - 0.5, a + 0.5, 5.2, 6, 0, 0.06, DARK);
    for (const v of [-41.5, -51.8, -60]) downpipe(e, ea(v), 0.2, EAST - 0.2, STEEL);
    // the gas and ventilation pipes inside their fence
    for (let i = 0; i < 4; i++) { const v = -51 - i * 0.9, u = HU + 0.5; frameBox(m, f, u - 0.14, u + 0.14, v - 0.14, v + 0.14, 0, 3.6 - 0.4 * (i % 2), STEEL); }

    // ---- the glass front under the canopy, the entrance by its east end, and the glass round the corner
    const g = hall.front;
    glassRow(g, PIER + 0.2, 25.2, 0.12, 3.4, DARK, 2.3);
    glassEntrance(g, 28, 5, 0.06, 3.3, DARK);
    glassRow(e, 0.4, 6.4, 0.12, 3.4, DARK, 2);

    // ---- the walls: white concrete below, grey sheets above, their tops along the roof's slope
    for (const [x, top] of [[w, WEST], [e, EAST], [g, WEST], [hall.back, WEST]] as const) {
        x.plain(0, x.len, -1.8, 0.35, PLINTH); x.plain(0, x.len, 0.35, SPLIT, WHITE); x.panels(0, x.len, SPLIT, top, GREY, 6, 1.2); x.done();
    }
    g.tri([0, WEST], [HU, WEST], [HU, EAST], GREY);
    hall.back.tri([0, WEST], [HU, WEST], [0, EAST], GREY);
    const o = 0.12, y = (u: number) => WEST + 0.1 + ((EAST - WEST) * u) / HU;
    m.quad(f.P(-o, FRONT + o, y(0)), f.P(HU + o, FRONT + o, y(HU)), f.P(HU + o, BACK - o, y(HU)), f.P(-o, BACK - o, y(0)), ROOF, f.N(-0.04, 0, 1));
    for (const [v, d] of [[FRONT + o, 1], [BACK - o, -1]] as const) m.quad(f.P(-o, v, y(0) + 0.02), f.P(HU + o, v, y(HU) + 0.02), f.P(HU + o, v, y(HU) - 0.2), f.P(-o, v, y(0) - 0.2), EDGE, f.N(0, d, 0));
    frameBox(m, f, -o, -o + 0.1, BACK - o, FRONT + o, WEST - 0.1, WEST + 0.13, EDGE); frameBox(m, f, HU + o - 0.1, HU + o, BACK - o, FRONT + o, EAST - 0.1, EAST + 0.13, EDGE);
    for (const [u, v, r, h] of [[27, -62, 1.3, 1], [23, -58, 0.5, 0.8], [16, -40, 0.6, 0.7]]) { frameBox(m, f, u - r, u + r, v - r * 0.7, v + r * 0.7, y(u) - 0.3, y(u) + h, STEEL); frameBox(m, f, u - r * 1.15, u + r * 1.15, v - r * 0.85, v + r * 0.85, y(u) + h, y(u) + h + 0.12, SLAB); }

    // ---- the loading dock
    const dock = blockWalls(m, f, DU, HU, BACK, DOCK);
    bigDoor(dock.left, 4.6, gy(DU - 0.6, DOCK + 4.6) + 0.1, 3, 3.2, DOOR);
    steelDoor(dock.back, 2, DOOR, 1, 2.15, 0, gy(HU - 2, DOCK - 0.6));
    for (const x of [dock.left, dock.right, dock.back]) { x.plain(0, x.len, -1.8, 0.35, PLINTH); x.plain(0, x.len, 0.35, 4.6, WHITE); x.done(); x.block(0, x.len, 4.5, 4.68, 0, 0.06, EDGE); }
    frameBox(m, f, DU, HU, DOCK, BACK, 4.5, 4.6, ROOF);

    // ---- the canopy
    const pier = blockWalls(m, f, 0, PIER, 0, FRONT);
    for (const x of [pier.front, pier.left, pier.right]) { x.plain(0, x.len, -1.5, 0.35, PLINTH); x.plain(0, x.len, 0.35, C0, WHITE); x.done(); }
    for (const [u0, u1, v0, v1] of [[-0.05, L + 0.05, FRONT, 0.05], [HU, L + 0.05, LOW0, FRONT]]) { frameBox(m, f, u0, u1, v0, v1, C0 + 0.02, C1, SLAB); m.quad(f.P(u0, v0, C0), f.P(u1, v0, C0), f.P(u1, v1, C0), f.P(u0, v1, C0), SOFFIT, [0, -1, 0]); }
    frameBox(m, f, -0.08, L + 0.08, 0.02, 0.09, C1 - 0.1, C1 + 0.06, EDGE); frameBox(m, f, L + 0.02, L + 0.09, LOW0, 0.09, C1 - 0.1, C1 + 0.06, EDGE);
    for (const [u, v] of POSTS) frameBox(m, f, u - 0.09, u + 0.09, v - 0.09, v + 0.09, -1, C0, POST);
    for (const u of [10, 15.4, 20.8]) frameBox(m, f, u - 0.9, u + 0.9, FRONT + 0.1, FRONT + 0.5, 0, 0.45, SILL);

    // ---- the cube on the canopy
    frameBox(m, f, 25.2, 27.8, -0.75, -0.2, C1, C1 + 2.75, BLUE);
    s.marks.add([f.P(25.25, -0.17, C1 + 0.1), f.P(27.75, -0.17, C1 + 0.1)], 2.55, lidl);
    s.marks.add([f.P(27.75, -0.78, C1 + 0.1), f.P(25.25, -0.78, C1 + 0.1)], 2.55, lidl);
});
