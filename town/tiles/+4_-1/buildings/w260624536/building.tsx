// Friskis&Svettis, Östra Esplanaden 20 (OSM w260624536): a dark grey gym hall under one long slope
// of roof, a lower wing along its west side, and the entrance in the wing's south end: a red portal
// behind an open corner under the roof. Sources and guesses in refs.md.
import { Color } from 'three';
import {
    CladWall, LocalFrame, blockWalls, downpipe, frameBox, glassEntrance, glaze, groundIn, signFace, solidBoxes, steelDoor, type GenBuilding,
    type SolidBox, type V3,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { friskis } from '../../marks.ts';

const DARK = new Color('#2b2e31'), DOOR = new Color('#565d63'), FRAME = new Color('#3a3f44'), PLINTH = new Color('#a9a7a1'), STEEL = new Color('#9aa0a3');
const GREY = new Color('#85898b'), EDGE = new Color('#63686b'), ROOF = new Color('#6d7377'), JOINT = new Color('#6f7476'), SOFFIT = new Color('#83888c'), RED = new Color('#e23a30'), WHITE = new Color('#dfe1e0'), POST = new Color('#b9bdbf'), RAIL = new Color('#a9aeb1'), GRILLE = new Color('#7f868a'), LAMP = new Color('#d9d7cb'), SEAT = new Color('#a08a6c');

/** u along the south front from the south-west corner eastwards, v out to the south. */
const SW: [number, number] = [1224.2, 115], SE: [number, number] = [1263.9, 122.6];
const FLOOR = 145.4;
const frame = () => new LocalFrame(SW[0], SW[1], Math.atan2(SE[1] - SW[1], SE[0] - SW[0]), FLOOR);
/** The hall from HU to L and back to BACK; the wing from 0 to HU, from IN (the entrance wall) back to WING. */
const L = 40.4, HU = 15.15, BACK = -51.6, WING = -57.5, IN = -4.5;
/** The hall's eaves on the east and on the west; the wing's on the west and where it meets the hall. */
const E0 = 4.7, E1 = 8.2, W0 = 4.5, W1 = 5.8;
const hallTop = (u: number) => E1 + ((E0 - E1) * (u - HU)) / (L - HU), wingTop = (u: number) => W0 + ((W1 - W0) * u) / HU;
/** The portal in the entrance wall. */
const P0 = 7.3, P1 = 11.5, PV = -3.5;

/** You walk in under the corner: only the walls, its post and its roof are solid. */
export const collider = (_gen: GenBuilding) => solidBoxes(frame(), [
    [HU, L, BACK, 0, -2, E1], [0, HU, WING, IN, -2, W1], [0, HU, IN, 0, 4, W1], [P0, P1, IN, PV, -2, 3.1], [0.05, 0.35, -0.35, -0.05, -2, 4], ...RAILS.map(railBox),
] as const);

/** Handrails: along the front's terrace, and along the ramp on the west side. */
type Rail = readonly [u0: number, v0: number, u1: number, v1: number];
const RAILS: Rail[] = [[17.2, 3.6, 29.6, 3.6], [29.6, 0.4, 29.6, 3.6], [-1.8, -35, -1.8, -6], [-1.8, -35, -0.3, -35]];
const railBox = ([u0, v0, u1, v1]: Rail): SolidBox => [Math.min(u0, u1) - 0.05, Math.max(u0, u1) + 0.05, Math.min(v0, v1) - 0.05, Math.max(v0, v1) + 0.05, -1, 1.9];

export default detail('friskis', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const hall = blockWalls(m, f, HU, L, 0, BACK), wing = blockWalls(m, f, 0, HU, IN, WING);

    // ---- the hall's south front: two wide windows with the red badge between and over them
    const g = hall.front;
    for (const [a0, a1] of [[1.6, 6.2], [7.3, 12.8]]) glaze(g, (a0 + a1) / 2, 1.3, a1 - a0, 2.3, { frame: FRAME, cols: 3, rows: 2, fw: 0.08 });
    s.marks.add(signFace(g, 3.7, 3.95, 2.6), 2.6, friskis);
    for (const a of [0.1, 6.8, 13.2, 19.4, 25.1]) g.block(a - 0.05, a + 0.05, 0, hallTop(HU + a) - 0.15, 0, 0.05, JOINT);

    // ---- the east side along Handelsvägen: white doors with a lamp beside each, high windows, the badge
    const e = hall.right, ey = (a: number) => gy(L + 0.6, -a);
    for (const a of [6.6, 18.3, 29.7, 48.1]) {
        steelDoor(e, a, WHITE, 1, 2.15, 0, ey(a) + 0.05);
        e.block(a - 1.55, a - 0.95, ey(a) + 2.4, ey(a) + 2.5, 0, 0.25, DARK); e.block(a - 0.1, a + 0.1, ey(a) + 2.75, ey(a) + 3, 0, 0.12, LAMP);
    }
    for (const a of [21.8, 36]) glaze(e, a, ey(a) + 2.55, a === 36 ? 3.8 : 2.6, 1.2, { frame: WHITE, cols: 3, fw: 0.08 });
    s.marks.add(signFace(e, 12.3, ey(12.3) + 1.35, 2.5), 2.5, friskis);
    for (const a of [0.3, 4.5, 15, 26, 39, 45.2, 51.3]) downpipe(e, a, ey(a), E0 - 0.1, EDGE);
    for (const a of [9.8, 20.4, 33.2, 42]) e.block(a - 0.04, a + 0.04, 0, E0, 0, 0.04, JOINT);
    // the ventilation's louvred box and its pipe, the electric cabinet by the corner
    e.block(19.9, 21.9, ey(21) + 0.1, ey(21) + 1.6, 0, 0.9, GRILLE);
    for (let y = 0.25; y < 1.5; y += 0.17) e.block(19.85, 21.95, ey(21) + y, ey(21) + y + 0.06, 0, 0.95, EDGE);
    e.block(20.3, 20.6, ey(21) + 1.6, 4, 0.1, 0.4, EDGE);
    e.block(0.4, 1, ey(0.7), ey(0.7) + 1.5, 0.1, 0.6, STEEL);

    // ---- the north side: the hall's windows and glass door, the wing's badge, window and white door
    const n = hall.back, ny = (a: number) => gy(L - a, BACK - 0.6);
    for (const a of [8.9, 14.9]) glaze(n, a, ny(a) + 2.4, 3.6, 1.2, { frame: WHITE, cols: 4, fw: 0.07 });
    glaze(n, 19.2, ny(19) + 3.6, 1.3, 1.2, { frame: WHITE, fw: 0.09 });
    glassEntrance(n, 21.6, 2.2, ny(21.6) + 0.05, 2.5, WHITE);
    downpipe(n, 20.2, ny(20), 6.2, POST);
    for (const a of [0.2, 6.2, 12, 17.6]) n.block(a - 0.04, a + 0.04, 0, hallTop(L - a) - 0.1, 0, 0.04, JOINT);
    const wn = wing.back, wy = (a: number) => gy(HU - a, WING - 0.6);
    s.marks.add(signFace(wn, 6.8, wy(6.8) + 2.3, 2.5), 2.5, friskis);
    glaze(wn, 2.3, wy(2.3) + 2.4, 3.2, 1.2, { frame: WHITE, cols: 4, fw: 0.07 });
    const jog = new CladWall(m, f, HU, BACK, 0, -1, 1, 0, BACK - WING), jy = (a: number) => gy(HU + 0.6, BACK - a);
    glaze(jog, 4.2, jy(4) + 2.4, 2.4, 1.2, { frame: WHITE, cols: 3, fw: 0.07 });

    // ---- the west side: strips of windows over the ramp, a white door by the north end
    const w = wing.left, wa = (v: number) => v - WING, wg = (v: number) => gy(-0.6, v);
    for (const [v0, v1] of [[-33, -18], [-14, -5.6]]) glaze(w, wa((v0 + v1) / 2), wg((v0 + v1) / 2) + 1.7, v1 - v0, 1.4, { frame: WHITE, cols: Math.round((v1 - v0) / 1.7), fw: 0.07 });
    steelDoor(w, 3, WHITE, 1, 2.15, 0, wg(-54.5) + 0.05); steelDoor(w, wa(-35.8), WHITE, 1, 2.15, 0, wg(-35.8) + 0.05);
    for (const v of [-50, -40, -16, -5]) downpipe(w, wa(v), wg(v), W0 - 0.1, EDGE);

    // ---- the entrance in the open corner: window, red portal with glass doors, grey doors, benches
    const b = wing.front;
    glaze(b, 5.5, 0.7, 2.6, 2, { frame: FRAME, cols: 2, fw: 0.08 });
    steelDoor(b, 13.4, STEEL, 1.8, 2.15, 0, 0.05);
    const portal = blockWalls(m, f, P0, P1, PV, IN);
    glassEntrance(portal.front, 2.2, 3, 0.05, 2.7, FRAME);
    for (const x of [portal.front, portal.left, portal.right]) { x.panels(0, x.len, -0.5, 3.1, RED, 6, 4); x.done(); }
    frameBox(m, f, P0, P1, IN, PV, 3.05, 3.12, RED);
    for (const [u0, u1] of [[0.6, 3.2], [4.2, 6.6]]) { frameBox(m, f, u0, u1, IN + 0.1, IN + 0.55, 0.38, 0.45, SEAT); for (const u of [u0 + 0.1, u1 - 0.2]) frameBox(m, f, u, u + 0.1, IN + 0.15, IN + 0.5, -0.3, 0.38, STEEL); }

    // ---- the walls, their tops along the slopes
    const clad = (x: CladWall, top: number, bottom = 0.25) => { if (bottom < 1) x.plain(0, x.len, -1.8, bottom, PLINTH); x.panels(0, x.len, bottom, top, GREY, 5.9, 1.15); x.done(); };
    clad(g, E0); g.tri([0, E0], [g.len, E0], [0, E1], GREY);
    clad(n, E0); n.tri([0, E0], [n.len, E0], [n.len, E1], GREY);
    clad(e, E0); clad(w, W0);
    clad(wn, W0); wn.tri([0, W0], [wn.len, W0], [0, W1], GREY);
    clad(b, W0); b.tri([0, W0], [b.len, W0], [b.len, W1], GREY);
    clad(jog, W1);
    // the hall's west wall: whole in the open corner, over the wing's roof behind it
    const hw = hall.left, inner = new CladWall(m, f, HU, IN, 0, 1, -1, 0, -IN);
    clad(inner, W1); hw.panels(0, hw.len, W1 - 0.4, E1, GREY, 5.9, 1.15); hw.done();

    // ---- the roofs, their edges, and the corner's soffit and post
    const o = 0.12, k = (E0 - E1) / (L - HU), kw = (W1 - W0) / HU;
    const slab = (u0: number, u1: number, v0: number, v1: number, top: (u: number) => number, slope: number, thick: number) => {
        const p = (u: number, v: number, d = 0): V3 => f.P(u, v, top(u) + 0.1 + d);
        m.quad(p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1), ROOF, f.N(-slope, 0, 1));
        for (const [v, d] of [[v0, -1], [v1, 1]]) m.quad(p(u0, v, 0.03), p(u1, v, 0.03), p(u1, v, -thick), p(u0, v, -thick), EDGE, f.N(0, d, 0));
        for (const [u, d] of [[u0, -1], [u1, 1]]) m.quad(p(u, v0, 0.03), p(u, v1, 0.03), p(u, v1, -thick), p(u, v0, -thick), EDGE, f.N(d, 0, 0));
    };
    slab(HU - o, L + o, BACK - o, o, hallTop, k, 0.25);
    slab(-o, HU + 0.03, WING - o, o, wingTop, kw, 0.25);
    // the front edge of the open corner is deeper
    m.quad(f.P(-o, o, wingTop(0) - 0.55), f.P(HU, o, wingTop(HU) - 0.55), f.P(HU, o, wingTop(HU) - 0.1), f.P(-o, o, wingTop(0) - 0.1), EDGE, f.N(0, 1, 0));
    m.quad(f.P(-o, IN, wingTop(0) - 0.55), f.P(-o, o, wingTop(0) - 0.55), f.P(-o, o, wingTop(0) - 0.1), f.P(-o, IN, wingTop(0) - 0.1), EDGE, f.N(-1, 0, 0));
    m.quad(f.P(-o, IN, wingTop(0) - 0.55), f.P(HU, IN, wingTop(HU) - 0.55), f.P(HU, o, wingTop(HU) - 0.55), f.P(-o, o, wingTop(0) - 0.55), SOFFIT, [0, -1, 0]);
    frameBox(m, f, 0.05, 0.35, -0.35, -0.05, -0.6, wingTop(0) - 0.5, POST);
    // what stands on the roofs
    for (const [u, v, r, h] of [[7, -16, 1.1, 0.7], [9.5, -30, 0.8, 0.6], [6, -50, 1, 0.6]]) { frameBox(m, f, u - r, u + r, v - r, v + r, wingTop(u) - 0.2, wingTop(u) + h, STEEL); frameBox(m, f, u - r * 1.1, u + r * 1.1, v - r * 1.1, v + r * 1.1, wingTop(u) + h, wingTop(u) + h + 0.1, GRILLE); }

    // ---- the handrails
    for (const [u0, v0, u1, v1] of RAILS) {
        const len = Math.hypot(u1 - u0, v1 - v0), N = Math.max(1, Math.round(len / 1.5));
        for (let i = 0; i < N; i++) {
            const at = (t: number): [number, number] => [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t], p = at(i / N), q = at((i + 1) / N), yp = gy(...p), yq = gy(...q);
            for (const c of i + 1 === N ? [p, q] : [p]) frameBox(m, f, c[0] - 0.025, c[0] + 0.025, c[1] - 0.025, c[1] + 0.025, gy(...c) - 0.2, gy(...c) + 1.05, RAIL);
            const nrm: [number, number] = Math.abs(u1 - u0) > Math.abs(v1 - v0) ? [0, 1] : [1, 0];
            for (const y of [0.15, 0.55, 1.02]) for (const d of [-1, 1]) m.quad(f.P(...p, yp + y), f.P(...q, yq + y), f.P(...q, yq + y + 0.05), f.P(...p, yp + y + 0.05), RAIL, f.N(nrm[0] * d, nrm[1] * d, 0));
        }
    }
});
