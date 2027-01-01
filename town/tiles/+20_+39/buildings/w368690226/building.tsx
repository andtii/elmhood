// Funkisfabriken, Gemlagatan 1 in Diö: the furniture factory Gemla built from 1929. A white block of four storeys with a
// flat roof and the firm's letters standing on it, and behind it the long low wing under a dark pitched roof. See refs.md.
// Everything in the building's frame: u to the east, v to the south, y over its base.
import { Color } from 'three';
import {
    FacadeStyle, LocalFrame, MeshBuilder, TileWall, covering, downpipe, flatRoof, footprintUV, frameBox, glaze, type GenBuilding, type Site, type V3,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

type P2 = [number, number];
const C = {
    wall: new Color('#e4e0d5'), plinth: new Color('#a9a69c'), frame: new Color('#f1efe8'), sill: new Color('#d3cfc3'), vent: new Color('#8d8a82'),
    felt: new Color('#4b504e'), eternit: new Color('#55544f'), under: new Color('#cfcbc0'), steel: new Color('#4a4038'), gold: '#ffc42e', back: '#8a6a1c',
    door: new Color('#3c4a44'), step: new Color('#9b9890'), sheet: new Color('#8e9698'),
};
/** The block's corners (west, east, north, south), its top, its storeys and the lowest window's sill. */
const W = 20.15, E = 41.05, N = -28.4, S = 26.89, TOP = 14.9, STOREY = 3.75, SILL = 1.15;
/** The wing: its eaves, its ridge, and the higher part next to the block (from u = JOINT). */
const EAVE = 4.7, RIDGE = 9.3, JOINT = 2.12, HIGH = 5.7, LINE: P2[] = [[-41.05, 14.9], [JOINT, 13.4], [W, 13.4]];
/** The bays of the long front, and the one with the main door. */
const BAYS = 20, DOOR = 18;

/** Three casements side by side, each of two by five panes. */
function window3(w: TileWall, a: number, y: number, wd = 2.1, h = 1.65) {
    glaze(w, a, y, wd, h, { frame: C.frame, cols: 3, bar: 0.11, fw: 0.08, depth: 0.1, sill: C.sill });
    const a0 = a - wd / 2;
    for (let i = 0; i < 3; i++) { const x = a0 + (wd * (i + 0.5)) / 3; w.rect(x - 0.015, x + 0.015, y + 0.08, y + h - 0.08, -0.075, C.frame); }
    for (let i = 1; i < 5; i++) { const q = y + (h * i) / 5; w.rect(a0 + 0.08, a0 + wd - 0.08, q - 0.015, q + 0.015, -0.074, C.frame); }
}

/** The wall from p to q, its outside to the right of the way there as the map lies. */
function between(m: MeshBuilder, f: LocalFrame, p: P2, q: P2) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), tu = (q[0] - p[0]) / l, tv = (q[1] - p[1]) / l;
    return new TileWall(m, f, p[0], p[1], tu, tv, -tv, tu, l);
}

/** The four walls of the block, bare. */
const blockWalls = (m: MeshBuilder, f: LocalFrame) => ({
    south: between(m, f, [W, S], [E, S]), east: between(m, f, [E, S], [E, N]), north: between(m, f, [E, N], [W, N]), west: between(m, f, [W, N], [W, S]),
});

/** The wing's roof: its slopes as triangles and quads, every corner (u, v, y). */
function wingRoof(r: P2[]) {
    const [a, b, c] = LINE, ends = r[3]!, far = r[4]!, chamfer = r[2]!, k = (a![1] - ends[1]) / (a![1] + 1.12), y3 = RIDGE - k * (RIDGE - EAVE);
    return {
        /** the eaves' height where the wing's north-west corner is cut */
        y3,
        south: [[a!, RIDGE], [b!, RIDGE], [r[5]!, EAVE], [far, EAVE]] as [P2, number][],
        north: [[a!, RIDGE], [b!, RIDGE], [[JOINT, -1.13], EAVE], [chamfer, EAVE], [ends, y3]] as [P2, number][],
        highSouth: [[b!, RIDGE + 0.25], [c!, RIDGE + 0.25], [[W, 28.4], HIGH], [[JOINT, 28.39], HIGH]] as [P2, number][],
        highNorth: [[b!, RIDGE + 0.25], [c!, RIDGE + 0.25], [[W, -1.14], HIGH], [[JOINT, -1.13], HIGH]] as [P2, number][],
    };
}

/** What one runs into: the block, the wing and its roof. */
export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(g), r = footprintUV(g), low = -4, roof = wingRoof(r);
    frameBox(m, f, W, E, N, S, low, TOP + 0.3, C.wall);
    for (let i = 1; i < 8; i++) { const w = between(m, f, r[i]!, r[i + 1]!); w.rect(0, w.len, low, i > 4 ? HIGH : EAVE, 0, C.wall); }
    for (const s of Object.values(roof)) if (Array.isArray(s)) fan(m, f, s, 0, C.eternit);
    return m.trimesh();
}

/** A slope, its corners round from the ridge; `up` metres over where it lies. */
function fan(m: MeshBuilder, f: LocalFrame, pts: [P2, number][], up: number, colour: Color, fv?: ReturnType<typeof covering>, down = false) {
    const p = pts.map(([[u, v], y]): V3 => f.P(u, v, y + up)), run = 15, at = pts.map(([[u], y]) => fv?.(u, (run * (y - EAVE)) / (RIDGE - EAVE)));
    for (let i = 1; i + 1 < p.length; i++) m.tri(p[0]!, p[i]!, p[i + 1]!, colour, [0, down ? -1 : 1, 0], at[0], at[i], at[i + 1]);
}

function block(s: Site) {
    const { m, f } = s, { south, east, north, west } = blockWalls(m, f);
    const row = (w: TileWall, n: number, a0: number, a1: number, skip: (i: number, k: number) => boolean = () => false) => {
        for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
            const a = a0 + ((a1 - a0) * (i + 0.5)) / n, y = SILL + k * STOREY;
            if (skip(i, k)) continue;
            window3(w, a, y); if (k) w.rect(a - 0.09, a + 0.09, y - 1, y - 0.82, 0.01, C.vent);
        }
        for (let i = 3; i < n; i += 3) downpipe(w, a0 + ((a1 - a0) * i) / n, s.low + 0.4, TOP, C.frame);
    };
    // (behind the wing's higher part there is no window)
    row(south, 7, 0.4, south.len - 0.4, (i, k) => k < 2 && i < 2);
    row(east, BAYS, 0.3, east.len - 0.3, (i, k) => !k && i === DOOR);
    row(north, 7, 0.4, north.len - 0.4);
    row(west, 9, 0.4, 26);
    const a = 0.3 + ((east.len - 0.6) * (DOOR + 0.5)) / BAYS, wide = 1.9, g = Math.min(0, s.gnd(east, a, 1.2));
    east.door(a, 0.1, wide, 2.3, { colour: C.door, casing: C.frame, casingW: 0.1, double: true, glazed: 0.6, fanlight: 0.5, sash: C.frame, crown: false });
    for (const x of [a - wide / 2 - 0.55, a + wide / 2 + 0.15]) east.block(x, x + 0.4, g - 0.2, 3.25, 0, 0.45, C.wall);
    east.block(a - wide / 2 - 0.75, a + wide / 2 + 0.75, 3.25, 3.5, 0, 0.75, C.wall);
    for (let i = 0; 0.1 - i * 0.16 > g; i++) east.block(a - wide / 2 - 0.15, a + wide / 2 + 0.15, g - 0.3, 0.1 - i * 0.16, 0, 0.7 + i * 0.32, C.step);
    for (const w of [south, east, north, west]) { w.plain(0, w.len, s.low, 0.35, C.plinth); w.plain(0, w.len, 0.35, TOP, C.wall); w.done(); }
    flatRoof(m, f, [[E, S], [E, N], [W, N], [W, S]], TOP, 0.12, 0.22, C.felt, C.under, C.under);
    // the lift's house on the roof
    frameBox(m, f, 27.5, 31, 3, 7.5, TOP + 0.2, TOP + 2.5, C.wall, { top: C.felt, under: false });
}

function wing(s: Site) {
    const { m, f, ring: r } = s, roof = wingRoof(r), fv = covering(FacadeStyle.Sheet, 15);
    for (const k of ['south', 'north', 'highSouth', 'highNorth'] as const) { fan(m, f, roof[k], 0.14, C.eternit, fv); fan(m, f, roof[k], 0, C.under, undefined, true); }
    // the edge of the roof along the eaves and the gable
    const edge = (p: P2, yp: number, q: P2, yq: number) => {
        const w = between(m, f, p, q), at = (o: [number, number]) => w.uv(o[0], o[1]); const n = f.N(w.nu, w.nv, 0);
        const [a, b] = [at([0, 0.25]), at([w.len, 0.25])], [c, d] = [at([0, 0]), at([w.len, 0])];
        m.quad(f.P(a[0], a[1], yp - 0.2), f.P(b[0], b[1], yq - 0.2), f.P(b[0], b[1], yq + 0.1), f.P(a[0], a[1], yp + 0.1), C.under, n);
        m.quad(f.P(a[0], a[1], yp + 0.1), f.P(b[0], b[1], yq + 0.1), f.P(d[0], d[1], yq + 0.15), f.P(c[0], c[1], yp + 0.15), C.eternit, [0, 1, 0]);
    };
    const walls = Array.from({ length: 7 }, (_, i) => between(m, f, r[i + 1]!, r[i + 2]!)), [back, cut, end, front, jog, high, last] = walls as [TileWall, TileWall, TileWall, TileWall, TileWall, TileWall, TileWall];
    const row = (w: TileWall, a0: number, a1: number, step: number, y: number, h: number, skip: (a: number) => boolean = () => false) => {
        const n = Math.floor((a1 - a0) / step); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; if (!skip(a)) window3(w, a, y, 2.1, h); }
    };
    row(front, 0.5, front.len - 0.5, 2.7, 1.2, 2.5); row(front, 0.5, front.len - 0.5, 2.7, -1.75, 1.45, (a) => a > 24 && a < 30);
    row(high, 0.6, high.len - 0.6, 2.8, 1.6, 2.5); row(high, 0.6, high.len - 0.6, 2.8, -1.6, 1.45);
    row(back, 18.5, back.len - 0.5, 2.9, 1.2, 2.3); row(back, 0.5, 18, 2.9, 1.2, 2.5); row(end, 1, end.len - 1, 2.9, 1.2, 2.3); row(cut, 1, cut.len - 1, 3, 1.2, 2.3);
    for (const w of walls) { w.plain(0, w.len, s.low, w === high || w === jog || w === last ? HIGH : EAVE, C.wall); downpipe(w, 0.2, s.low + 0.4, EAVE - 0.1, C.frame); }
    // over the eaves' height: the cut corner, the gable to the west
    cut.plainGable(EAVE, [[0, EAVE], [cut.len, roof.y3]], C.wall);
    const mid = LINE[0]![1] - r[3]![1]; end.plainGable(EAVE, [[0, roof.y3], [mid, RIDGE], [end.len, EAVE]], C.wall);
    window3(end, mid, 5.9, 2.1, 1.6);
    // the higher part's west side over the wing's roof, and the piece of it that stands before the block
    for (const [v, e] of [[28.39, EAVE], [-1.13, EAVE]] as const) {
        const q = (y: number, at: number) => f.P(JOINT, at, y);
        m.quad(q(RIDGE, LINE[1]![1]), q(e - 0.4, v), q(HIGH + 0.1, v), q(RIDGE + 0.35, LINE[1]![1]), C.wall, f.N(-1, 0, 0));
    }
    frameBox(m, f, W, 25.03, S, 28.4, HIGH - 0.1, HIGH + 0.1, C.eternit);
    edge(r[4]!, EAVE, r[5]!, EAVE); edge(r[6]!, HIGH, r[7]!, HIGH); edge([JOINT, -1.13], EAVE, r[2]!, EAVE); edge([W, -1.14], HIGH, [JOINT, -1.13], HIGH); edge(r[2]!, EAVE, r[3]!, roof.y3); edge(r[3]!, roof.y3, LINE[0]!, RIDGE); edge(LINE[0]!, RIDGE, r[4]!, EAVE);
    for (const w of walls) w.done();
    frontispiece(s);
    // the dust from the saws was blown out here
    frameBox(m, f, -14.5, -11, 27.6, 30.2, -2.6, 2.2, C.sheet); frameBox(m, f, -11, -8.6, 27.4, 29.2, -2.6, 0.4, C.sheet.clone().multiplyScalar(0.85)); frameBox(m, f, -13.4, -12.4, 25.5, 28.2, 2.2, 3, C.sheet);
}

/** The broad gable in the wing's southern slope, near its western end, flush with the wall. */
function frontispiece({ m, f, ring: r }: Site) {
    const wall = between(m, f, r[4]!, r[5]!), a0 = 5, a1 = 10.5, mid = (a0 + a1) / 2, side = 7.3, top = 8.9;
    const fw = between(m, f, wall.uv(a0, 0.03) as P2, wall.uv(a1, 0.03) as P2), hw = (a1 - a0) / 2;
    fw.plain(0, a1 - a0, EAVE - 0.3, side, C.wall); fw.plainGable(side, [[0, side], [hw, top], [a1 - a0, side]], C.wall); window3(fw, hw, 5.2, 1.9, 1.9); fw.done();
    /** how far in from the wall the wing's slope is as high as y */
    const inTo = (y: number) => ((y - EAVE) / (RIDGE - EAVE)) * 10.2;
    const P = (a: number, o: number, y: number): V3 => { const [u, v] = wall.uv(a, o); return f.P(u, v, y); };
    for (const [a, d] of [[a0, -1], [a1, 1]] as const) {
        m.tri(P(a, 0.03, EAVE), P(a, 0.03, side), P(a, -inTo(side), side), C.wall, f.N(wall.tu * d, wall.tv * d, 0));
        const x = a + d * 0.3, y = side - 0.15, n = f.N(wall.tu * d, wall.tv * d, 1.6);
        m.quad(P(mid, 0.35, top + 0.15), P(x, 0.35, y), P(x, -inTo(y), y), P(mid, -inTo(top), top + 0.15), C.eternit, n);
        m.quad(P(mid, 0.35, top), P(x, 0.35, y - 0.15), P(x, 0.35, y + 0.02), P(mid, 0.35, top + 0.17), C.under, f.N(wall.nu, wall.nv, 0));
    }
}

/** The letters on the roof, read from the road to the east: metres from the block's southern end, and over the roof. */
const WORDS = [['GEMLA', 6.5, 11, 1.3], ['FABRIKERS', 22.5, 19, 1.3], ['A-B', 45, 6.4, 1.3], ['MÖBLER', 24.5, 13, 3.6]] as const, TALL = 3, AT = 37.5;
function letters({ m, f, marks }: Site) {
    const y0 = TOP + 0.22;
    for (const [text, a, l, up] of WORDS) {
        const line = (u: number, lift = 0): V3[] => [f.P(u, S - a, y0 + up + lift), f.P(u, S - a - l, y0 + up + lift)];
        for (const [u, fg] of [[AT - 0.14, C.back], [AT, C.gold]] as const) marks.add(line(u), TALL, { fg, weight: '900', spacing: 0.2, lines: [{ text }] });
        // the steel they stand on
        for (const y of [up + 0.6, up + 2.1]) frameBox(m, f, AT - 0.3, AT - 0.24, S - a - l, S - a, y0 + y, y0 + y + 0.07, C.steel);
        if (up > 2) continue; // (it stands on the same posts)
        for (let k = 0, n = Math.round(l / 2.4); k <= n; k++) {
            const v = S - a - (l * k) / n, high = text === 'FABRIKERS' && k > 0 && S - v < 37.5 ? 6 : 3.6;
            frameBox(m, f, AT - 0.34, AT - 0.26, v - 0.04, v + 0.04, y0 - 0.02, y0 + high, C.steel);
            m.quad(f.P(AT - 0.3, v - 0.03, y0 + high * 0.8), f.P(AT - 0.3, v + 0.03, y0 + high * 0.8), f.P(AT - 2, v + 0.03, y0), f.P(AT - 2, v - 0.03, y0), C.steel, f.N(-0.5, 0, 0.5));
        }
    }
}

export default detail('Funkisfabriken', function* (s) { block(s); yield; wing(s); yield; letters(s); });
