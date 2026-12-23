// Haganässkolan, Källargatan 38A (OSM w260626004): the school's brown and white wings on a slope,
// two storeys to the west; the blue sports hall with its yellow and red blocks; Haganäsbadet, the
// swimming hall, to the south-east; the round gable and the glass front beside it. Sources and
// guesses in refs.md. Heights are over school.ts's BASE.
import { Color } from 'three';
import { CladWall, MeshBuilder, downpipe, frameBox, glassEntrance, glaze, groundIn, lathe, signFace, steelDoor, type GenBuilding, type SolidBox, type V3 } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { badet, bigFace, schoolSign } from '../../marks.ts';
import { BASE, BLACK, BRICK, CONCRETE, EAST, EDGE, GALV, LEDGE, ROOF, SHINGLE, WHITE, WOOD, edgeWall, flatTop, outline, schoolFrame, schoolWall } from '../../school.ts';
import { DOOR_H, DOOR_W, FLOOR as FLOOR_IN, hallInside, hallShell } from '../../sporthall.ts';
import * as bad from '../../badhus.ts';

const DARK = new Color('#2b2e31'), FRAME = new Color('#3a3f44');
const BLUE = new Color('#8ab2de'), YELLOW = new Color('#eab65a'), RED = new Color('#b9474b'), OLIVE = new Color('#8b8a63'), BLIND = new Color('#d3bfae'), CREAM = new Color('#e8dcae'), PLANK = new Color('#8f8576'), ORANGE = new Color('#c8843f'), PORTAL = new Color('#c9552f'), GREY = new Color('#8e979c');

/** Roof heights: the west wing, the middle, the east parts with the swimming hall and the low bits (both over EAST), the sports hall. */
const TW = 7.6, TM = 8.4, TE = 10.2, TL = 9.6, TH = 11.3;
/** The west wing's floor, and its gabled south part with the sign. */
const FW = 3.1, G0 = -1, G1 = 15.8, G2 = 34.8, PEAK = 8.9, DROP = 8.3, SOUTH = 7.1;
/** The porch in front of it: its outer edge, its ends, its stairs. */
const PU = -92.4, PV0 = -0.5, PV1 = 18.5, S0 = 11, S1 = 13, SOUT = -96.4, WALL = -89.5;

/** Every part as [u0, u1, v0, v1, roof over BASE]. */
const PARTS = [
    [-89.5, -63.3, -70.3, G0, TW], [-72.6, -44.3, -28, 42.7, TM], [-44.3, -25, -28, 51.8, TM], [-25, -4.2, -28, bad.OV0, TE + EAST], [-4.2, 6.4, 0, bad.OV0, TE + EAST],
    // (Haganäsbadet south of them is a room one walks into: badhus.ts)
    [0, 41.5, -23.4, 35.5, TE + EAST], [-28.6, -4.2, -62.4, 0, TE + EAST], [0, 41.2, -90.7, -23.4, TE + EAST], [41.2, 50.9, -23.4, -8.1, TL + EAST], [41.2, 48.8, -8.1, 0.9, TL + EAST], [41.2, 46.2, 0.9, 4.2, TL + EAST],
    // the sports hall: its west part is a room one walks into (sporthall.ts), the east part stays solid
    [-72.6, -44.3, 42.7, 72.9, TH],
] as const;

export const collider = (_gen: GenBuilding) => {
    const m = new MeshBuilder(), f = schoolFrame();
    const boxes: SolidBox[] = [
        ...PARTS.map(([u0, u1, v0, v1, t]): SolidBox => [u0, u1, v0, v1, -4, t]), [WALL, -72.6, G0, G2, -4, 8],
        [PU, WALL, PV0, PV1, -4, FW - 0.05], [PU - 0.1, PU, PV0, S0, -4, 4.3], [PU - 0.1, PU, S1, PV1, -4, 4.3], [PU, WALL, PV0 - 0.1, PV0, -4, 4.3], [PU, WALL, PV1, PV1 + 0.1, -4, 4.3],
        [SOUT, PU, S0 - 0.1, S0, -4, 2.6], [SOUT, PU, S1, S1 + 0.1, -4, 2.6],
    ];
    for (const b of [...boxes, ...hallShell(TH), ...bad.badShell(TE + EAST), ...bad.doorSteps()]) frameBox(m, f, ...b, DARK);
    m.quad(f.P(PU, S0, FW - 0.05), f.P(PU, S1, FW - 0.05), f.P(SOUT, S1, 0.5), f.P(SOUT, S0, 0.5), DARK, f.N(-0.5, 0, 1));
    return m.trimesh();
};

export default detail('haganasskolan', (s) => {
    const { m } = s, f = schoolFrame(), fe = schoolFrame(EAST), ring = outline(s.g, f), gy = groundIn(s, f, BASE), gyEast = groundIn(s, fe, BASE + EAST);
    /** A wall of the outline: 0 to 15 and 28 to 31 are the east's. */
    const inEast = (i: number) => i < 16 || i > 27, wall = (i: number) => edgeWall(m, inEast(i) ? fe : f, ring, i);

    // ---- the plain wings: [edge of the outline, floor, roof, where doors go]
    for (const [i, F, T, doors] of [
        [0, 5.8, TE, [30]], [1, 5.8, TE, [38]], [2, 5.8, TE, [22, 60]], [3, 5.8, TE, []], [4, 5.8, TL, [1.2]], [5, 5.8, TL, []], [6, 5.8, TL, [4.5]], [7, 5.8, TL, []], [8, 5.8, TL, []], [9, 5.8, TL, []],
        [15, 4.2, TE, []], [16, 2, TM, []], [22, FW, SOUTH, []], [24, FW, TW, []], [25, FW, TW, [5]], [26, FW, TM, []], [27, FW, TM, []], [28, 5.8, TE, [20]], [29, 5.8, TE, []], [30, 5.8, TE, [25]], [31, 5.8, TE, []],
    ] as const) {
        const w = wall(i);
        for (const a of doors) { const [u, v] = [w.at(a, 0, 0.6)[0], w.at(a, 0, 0.6)[2]]; steelDoor(w, a, GREY, 1, 2.15, 0, s.ground((u - s.f.cx) * s.f.c + (v - s.f.cz) * s.f.s, -(u - s.f.cx) * s.f.s + (v - s.f.cz) * s.f.c) + s.g.base - BASE - (inEast(i) ? EAST : 0)); }
        schoolWall(w, F, T); w.done();
        for (let a = 0.4; a < w.len; a += 12) downpipe(w, a, F - 1.5, T - 0.2, LEDGE);
    }

    // ---- the long west front: two storeys, then the gabled part with the school's sign
    {
        const w = wall(23), a = (v: number) => v + 70.3, K = a(G0), top = (v: number) => v < G1 ? TW + ((PEAK - TW) * (v - G0)) / (G1 - G0) : DROP + ((SOUTH - DROP) * (v - G1)) / (G2 - G1);
        glaze(w, a(-1.8), 0.8, 1.4, 1.6, { frame: WHITE, cols: 2 });
        for (const v of [1.2, 5, 14.6]) w.door(a(v), FW, 1.1, 2.15, { colour: WHITE, casing: WHITE, casingW: 0.07, glazed: 0.5, crown: false });
        schoolWall(w, FW, TW, 0, K, [12, 20, 31, 37.5, 41, 48.5, 55.5]);
        for (const [v0, v1] of [[6, 13.4], [15.8, 34.4]]) for (let v = v0, n = Math.round((v1 - v0) / 4.6), k = (v1 - v0) / n, i = 0; i < n; i++) glaze(w, a(v + k * (i + 0.5)), FW + 0.95, k - 0.2, 1.4, { frame: WOOD, cols: 3, fw: 0.14, bar: 0.24 });
        w.plain(K, w.len, -2, FW, CONCRETE); w.brick(K, w.len, FW, FW + 0.95, BRICK); w.panels(K, w.len, FW + 0.95, FW + 2.35, WOOD, 1.2, 2); w.panels(K, w.len, FW + 2.35, SOUTH, SHINGLE, 0.6, 0.45);
        for (const [p, q, r] of [[[K, SOUTH], [a(G1), SOUTH], [a(G1), PEAK]], [[K, SOUTH], [a(G1), PEAK], [K, TW]], [[a(G1), SOUTH], [a(G2), SOUTH], [a(G1), DROP]]] as [number, number][][]) w.tri(p, q, r, SHINGLE);
        w.done();
        for (const x of [0.3, 14, 27, 40, 53, 66]) downpipe(w, x, 0.6, TW - 0.2, LEDGE);
        for (const [v0, v1] of [[G0, G1], [G1, G2]]) {
            const t0 = v0 === G0 ? TW : DROP, t1 = v1 === G1 ? PEAK : SOUTH;
            m.quad(f.P(WALL - 0.15, v0, t0 + 0.05), f.P(-72.6, v0, t0 + 0.05), f.P(-72.6, v1, t1 + 0.05), f.P(WALL - 0.15, v1, t1 + 0.05), ROOF, [0, 1, 0]);
            m.quad(f.P(WALL - 0.15, v0, t0 - 0.2), f.P(WALL - 0.15, v1, t1 - 0.2), f.P(WALL - 0.15, v1, t1 + 0.08), f.P(WALL - 0.15, v0, t0 + 0.08), EDGE, f.N(-1, 0, 0));
        }
        m.quad(f.P(WALL, G1, DROP), f.P(-72.6, G1, DROP), f.P(-72.6, G1, PEAK + 0.05), f.P(WALL, G1, PEAK + 0.05), EDGE, f.N(0, 1, 0));
        // the ledge over the south windows on its slanting stays
        w.block(a(PV1), w.len, FW + 2.5, FW + 2.58, 0, 0.9, LEDGE);
        for (let v = PV1 + 1; v < 34; v += 2.2) m.quad(w.at(a(v), FW + 3.1, 0), w.at(a(v) + 0.06, FW + 3.1, 0), w.at(a(v) + 0.06, FW + 2.6, 0.85), w.at(a(v), FW + 2.6, 0.85), LEDGE, f.N(-0.5, 0, 0.8));
        w.block(a(14.3), a(17.5), top(16.5) - 2.1, top(16.5) - 0.1, 0, 0.08, WHITE);
        s.marks.add(signFace(w, a(15.9), top(16.5) - 2.05, 3, 0.1), 1.9, schoolSign);

        // the walk along the upper floor, on thin posts, with a stair down
        const x0 = a(-40), x1 = a(-15);
        w.block(x0, x1, FW - 0.25, FW - 0.1, 0, 1.5, GALV); w.block(x0, x1, FW - 0.1, FW + 0.95, 1.46, 1.5, GREY); w.block(x0, x1, FW + 0.95, FW + 1, 1.43, 1.53, GALV);
        for (let x = x0 + 0.1; x < x1; x += 4.9) w.block(x, x + 0.1, -1.6, FW - 0.2, 1.35, 1.45, GALV);
        for (let i = 0; i < 12; i++) w.block(x1 + i * 0.36, x1 + i * 0.36 + 0.34, FW - 0.32 - i * 0.26, FW - 0.27 - i * 0.26, 0.2, 1.5, GALV);
        m.quad(w.at(x1, FW + 0.6, 1.5), w.at(x1 + 4.4, FW - 2.55, 1.5), w.at(x1 + 4.4, FW - 2.3, 1.5), w.at(x1, FW + 0.95, 1.5), GALV, w.n);

        // the porch: deck, screens of slats, posts, roof, stairs
        frameBox(m, f, PU, WALL, PV0, PV1, FW - 0.2, FW - 0.05, PLANK);
        for (const [v0, v1] of [[PV0, S0], [S1, PV1]]) { for (let v = v0; v < v1; v += 0.22) frameBox(m, f, PU - 0.06, PU, v, v + 0.13, gy(PU, v) - 0.1, 4.25, PLANK); frameBox(m, f, PU - 0.08, PU + 0.02, v0, v1, 4.2, 4.3, PLANK); }
        for (const v of [PV0, PV1 - 0.06]) for (let u = PU; u < WALL; u += 0.22) frameBox(m, f, u, u + 0.13, v, v + 0.06, -0.5, 4.25, PLANK);
        for (const v of [PV0, 2.4, 5.3, 8.2, S0, S1, 15.8, PV1]) frameBox(m, f, PU - 0.02, PU + 0.12, v - 0.07, v + 0.07, -0.5, FW + 2.3, PLANK);
        frameBox(m, f, PU - 0.15, WALL, PV0 - 0.4, PV1 + 0.3, FW + 2.3, FW + 2.42, EDGE); frameBox(m, f, PU - 0.23, PU - 0.15, PV0 - 0.4, PV1 + 0.3, FW + 2.26, FW + 2.4, LEDGE);
        const N = 9;
        for (let i = 0; i < N; i++) { const u = PU - (i * (PU - SOUT)) / N; frameBox(m, f, u - 0.42, u, S0, S1, FW - 0.33 - i * 0.28, FW - 0.27 - i * 0.28, PLANK); }
        for (const v of [S0, S1]) m.quad(f.P(PU, v, FW + 0.75), f.P(SOUT, v, 1.2), f.P(SOUT, v, 1.35), f.P(PU, v, FW + 0.95), PLANK, f.N(0, v === S0 ? -1 : 1, 0));
    }

    // ---- the glass doors between the school and the sports hall
    {
        const w = wall(21), y = gy(-73.4, 38.7);
        glaze(w, 1.3, y + 0.1, 2.2, 2.7, { frame: PORTAL, cols: 2, rows: 2, fw: 0.1 }); glassEntrance(w, 4, 2.4, y + 0.05, 2.75, PORTAL); glaze(w, 6.6, y + 0.1, 2.2, 2.7, { frame: PORTAL, cols: 2, rows: 2, fw: 0.1 });
        w.plain(0, w.len, -2, y + 3.1, CONCRETE); w.panels(0, w.len, y + 3.1, TM, WHITE, 1.2, 1.2); w.done();
        w.block(0, w.len, y + 2.95, y + 3.1, 0, 1.2, LEDGE);
    }

    // ---- the sports hall: blue sheets with a yellow band and red blocks, strips of windows in the band
    {
        /** Along a wall, from d = 0: what the upper band is made of, and where the red blocks hang. */
        const colours = (w: CladWall, at: (d: number) => number, length: number) => {
            for (let d = 0, i = 0; d < length - 1; d += 6, i++) {
                const e = Math.min(d + 6, length - 0.1), [a0, a1] = [Math.min(at(d + 0.05), at(e)), Math.max(at(d + 0.05), at(e))];
                if (i % 4 === 2 || i % 4 === 3) { glaze(w, (a0 + a1) / 2 + (i % 4 === 2 ? -0.4 : 0.4), 7.8, a1 - a0 - 1.2, 1.2, { frame: GREY, cols: 3, fw: 0.07 }); if (i % 4 === 3) w.block(a0, a0 + 0.6, 7.75, 9.05, 0, 0.03, YELLOW); }
                else w.block(a0, a1, 7.75, 9.05, 0, 0.03, YELLOW);
                const y = i % 2 ? 3.6 : 5; w.block(a0, a1, y, y + 1.35, 0, 0.03, RED);
            }
            for (let d = w === n || w === south ? 0.2 : 12; d < length; d += 12) downpipe(w, at(d), 0.5, TH - 0.1, LEDGE);
            w.plain(0, w.len, -2, 3.2, CONCRETE); w.panels(0, w.len, 3.2, TH, BLUE, 6, 1.2); w.done();
            w.block(0, w.len, TH - 0.12, TH + 0.12, 0, 0.1, EDGE);
        };
        const n = wall(20), west = wall(19), south = wall(18), east = wall(17);
        // the north door is the way into the hall's room (sporthall.ts): the client draws its leaves
        n.door(n.len - 14.5, FLOOR_IN, DOOR_W, DOOR_H, { colour: DARK, casing: DARK, casingW: 0.06, double: true, sash: DARK, crown: false, way: true }); glaze(n, n.len - 9.6, 5.2, 1.3, 1.3, { frame: GREY });
        steelDoor(west, 2.2, DARK, 1, 2.15, 0, gy(-117, 45));
        colours(n, (d) => n.len - d, n.len); colours(west, (d) => d, west.len); colours(south, (d) => d, south.len); colours(east, (d) => d, east.len);
        const over = new CladWall(m, f, -44.3, 42.7, -1, 0, 0, -1, 28.3), side = new CladWall(m, f, -44.3, 51.8, 0, -1, 1, 0, 9.1);
        for (const x of [over, side]) { x.panels(0, x.len, TM, TH, BLUE, 6, 1.2); x.done(); x.block(0, x.len, TH - 0.12, TH + 0.12, 0, 0.1, EDGE); }
        // the spiral stair on the west side
        const cu = -118, cv = 52, g = gy(cu, cv), H = 7.6;
        lathe(m, f, cu, cv, [[0.1, g - 0.2], [0.1, H + 1], [0, H + 1.02]], GALV, 6);
        for (let i = 0; i < 36; i++) {
            const t0 = (i * Math.PI) / 8, t1 = t0 + Math.PI / 8, y = g + ((i + 1) / 36) * (H - g), P = (r: number, t: number, yy: number): V3 => f.P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, yy);
            m.quad(P(0.1, t0, y), P(1.2, t0, y), P(1.2, t1, y), P(0.1, t1, y), GALV, [0, 1, 0]); m.quad(P(0.1, t0, y - 0.04), P(1.2, t0, y - 0.04), P(1.2, t1, y - 0.04), P(0.1, t1, y - 0.04), GREY, [0, -1, 0]);
            for (const d of [0, 0.5, 1]) for (const k of [-1, 1]) m.quad(P(1.2, t0, y + d - 0.1), P(1.2, t1, y + d + 0.1), P(1.2, t1, y + d + 0.15), P(1.2, t0, y + d - 0.05), GALV, f.N(Math.cos(t0) * k, Math.sin(t0) * k, 0));
        }
        frameBox(m, f, -117.4, -116.3, 51.2, 53, H - 0.1, H, GALV);
        hallInside(m, f, TH);
    }

    // ---- the glass front in the south-east, its white brick corner with the sign
    {
        const w = wall(11), F = 5.2, B = 23.6, n = 5, k = (B - 1.6) / n;
        for (let i = 0; i < n; i++) { const c = 1.6 + k * (i + 0.5); if (i === 1) { glassEntrance(w, c, k - 0.2, F, 2.6, ORANGE); continue; } glaze(w, c, F + 0.4, k - 0.2, 2.5, { frame: ORANGE, cols: 5, rows: 2, fw: 0.12, bar: 0.12 }); }
        w.plain(0, B, -2, F + 0.4, CONCRETE); w.panels(0, B, F + 0.4, F + 2.95, ORANGE, 1, 2.6); w.panels(0, B, F + 2.95, TE, SHINGLE, 0.6, 0.45); w.brick(B, w.len, -2, TE, BRICK); w.done();
        w.block(0, w.len, TE - 0.14, TE + 0.12, 0, 0.35, LEDGE);
        for (const a of [0.2, 7.4, 14.8, 22.4]) downpipe(w, a, F, TE - 0.2, LEDGE);
        s.marks.add(signFace(w, B + 3.1, F + 2.1, 2.2), 2.2, schoolSign);
        const e = wall(10);
        steelDoor(e, 2.6, LEDGE, 1, 2.15, 0, gyEast(42.2, 32.9) + 0.1);
        schoolWall(e, 5.6, TE, 17.5); e.brick(0, 17.5, -2, TE - 0.9, BRICK); e.metal(0, 17.5, TE - 0.9, TE, LEDGE); e.done();
        e.block(0, 17.5, TE - 0.12, TE + 0.12, 0, 0.1, EDGE);
    }

    // ---- the round gable beside it: shingles, a round window with a white cross, a vaulted roof behind
    {
        const w = wall(12), R = w.len / 2, sp = 10.4, N = 14, arc = (i: number): [number, number] => [R - Math.cos((Math.PI * i) / N) * R, sp + Math.sin((Math.PI * i) / N) * R];
        steelDoor(w, 3.4, GREY, 1, 2.15, 0, gyEast(9.8, 36.2) + 0.05);
        w.plain(0, w.len, -2, 7.9, WHITE); w.panels(0, w.len, 7.9, sp, SHINGLE, 0.6, 0.45); w.done();
        for (let i = 0; i < N; i++) w.tri([R, sp], arc(i + 1), arc(i), SHINGLE);
        const depth = -22;
        for (let i = 0; i < N; i++) { const [a0, y0] = arc(i), [a1, y1] = arc(i + 1); m.quad(w.at(a0, y0, 0.15), w.at(a1, y1, 0.15), w.at(a1, y1, depth), w.at(a0, y0, depth), BLACK, f.N((a0 + a1) / 2 - R, 0, (y0 + y1) / 2 - sp)); m.quad(w.at(a0, y0, 0.15), w.at(a1, y1, 0.15), w.at(R + (a1 - R) * 0.94, sp + (y1 - sp) * 0.94, 0.15), w.at(R + (a0 - R) * 0.94, sp + (y0 - sp) * 0.94, 0.15), EDGE, w.n); }
        const oy = 10.5, r = 1;
        for (let i = 0; i < 16; i++) {
            const t = (k: number): [number, number] => [R + Math.cos((Math.PI * k) / 8) * r, oy + Math.sin((Math.PI * k) / 8) * r], [p, q] = [t(i), t(i + 1)];
            m.tri(w.at(R, oy, 0.03), w.at(p[0], p[1], 0.03), w.at(q[0], q[1], 0.03), DARK, w.n);
            const big = ([x, y]: [number, number]): V3 => w.at(R + (x - R) * 1.12, oy + (y - oy) * 1.12, 0.05);
            m.quad(w.at(p[0], p[1], 0.05), w.at(q[0], q[1], 0.05), big(q), big(p), LEDGE, w.n);
        }
        w.block(R - 0.06, R + 0.06, oy - r, oy + r, 0.02, 0.06, LEDGE); w.block(R - r, R + r, oy - 0.06, oy + 0.06, 0.02, 0.06, LEDGE);
        frameBox(m, fe, 7.6, 10.4, 16, 19, 12, 13.8, EDGE); frameBox(m, fe, 4, 6, 20, 22, TE, 11.2, GREY);
    }

    // ---- Haganäsbadet: white panels under an olive band, blinds; the brick wall beside it with its face
    {
        const w = wall(13), B = 19.4, F = 4.1;
        for (const [a0, a1] of [[0.8, 4.2], [4.9, 8], [8.7, 11.7]]) { w.block(a0 - 0.1, a1 + 0.1, 4.85, 8.25, 0, 0.05, CREAM); w.block(a0, a1, 4.95, 8.15, 0.05, 0.08, BLIND); }
        // the way in to the pool (badhus.ts): the client draws its leaves
        w.door(bad.OV1 - bad.DOOR_V, bad.FLOOR - EAST, bad.DOOR_W, bad.DOOR_H, { colour: FRAME, casing: FRAME, casingW: 0.06, double: true, sash: FRAME, glazed: 0.8, crown: false, way: true });
        for (const b of bad.doorSteps()) frameBox(m, f, ...b, CONCRETE);
        s.marks.add(signFace(w, 15.6, 6.9, 3), 0.75, badet);
        w.block(17.9, 18.8, 7, 8.2, 0, 0.06, GREY); w.block(18, 18.8, 5.9, 6.5, 0, 0.35, LEDGE);
        w.plain(0, B, -2, F + 0.5, CONCRETE); w.panels(0, B, F + 0.5, 8.3, WHITE, 4, 4); w.panels(0, B, 8.3, TE, OLIVE, 4, 2); w.brick(B, w.len, -2, TE, BRICK); w.done();
        w.block(0, w.len, TE - 0.14, TE + 0.14, 0, 0.12, EDGE); downpipe(w, B, F, TE - 0.2, LEDGE); downpipe(w, 0.3, F, TE - 0.2, LEDGE);
        s.marks.add(signFace(w, 23.9, 6.2, 4), 3.4, bigFace);
        const so = wall(14);
        for (let a = 2; a < so.len - 5; a += 7) glaze(so, a + 2.4, F + 0.9, 4.8, 2.6, { frame: FRAME, cols: 4, fw: 0.08 });
        so.plain(0, so.len, -2, F + 0.5, CONCRETE); so.panels(0, so.len, F + 0.5, 8.3, WHITE, 4, 4); so.panels(0, so.len, 8.3, TE, OLIVE, 4, 2); so.done();
        so.block(0, so.len, TE - 0.14, TE + 0.14, 0, 0.12, EDGE);
    }

    // ---- the roofs
    flatTop(m, f, bad.OU0, bad.OU1, bad.OV0, bad.OV1, TE + EAST, SHINGLE, 0.4);
    for (const [u0, u1, v0, v1, t] of PARTS) flatTop(m, f, u0, u1, v0, v1, t, t === TH ? BLUE : SHINGLE, t === TH ? 1.2 : 1.6);
    frameBox(m, f, -86.5, -66, -67, -3, TW - 0.1, 9, BLACK);
    for (const [u0, u1] of [[-86.7, -86.4], [-66.1, -65.8]]) frameBox(m, f, u0, u1, -67, -3, 8.95, 9.1, GALV);
    for (const [u, v, r, h, t] of [[-60, 30, 1.6, 1.4, TM], [-68, 12, 1, 0.9, TM], [-50, 5, 1.4, 1, TM], [-15, 30, 1.6, 1.1, TE + EAST], [20, 10, 1.2, 1, TE + EAST], [24, 30, 0.8, 0.7, TE + EAST], [20, -60, 1.4, 1, TE + EAST], [-16, -30, 1.2, 0.9, TE + EAST], [-5, 60, 1, 0.8, TE + EAST], [-76, -60, 1, 2.1, TW]]) { frameBox(m, f, u - r, u + r, v - r * 0.7, v + r * 0.7, t - 0.1, t + h, GREY); frameBox(m, f, u - r * 1.1, u + r * 1.1, v - r * 0.8, v + r * 0.8, t + h, t + h + 0.12, EDGE); }
});
