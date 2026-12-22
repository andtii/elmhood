// The side of Norra Esplanaden 3–5 towards the car park, as seen in Street View from Hantverksgatan (refs.md):
//   - a low house of red brick beside Coop;
//   - the cream house's wing, a terrace on its roof, Coop's parking sign on its end;
//   - the cream house's own yard front between the wing and
//   - the hairdresser's low green wooden house, which reaches Hantverksgatan;
//   - low annexes behind that and behind the brick block.
// The frame is the building's: u runs south, v west.
import { Color } from 'three';
import {
    CladWall, type LocalFrame, type MeshBuilder, type Signs, type Wall, type WindowOptions, barRail, boxDormer, chimney, downpipe, flatRoof, frameBox, gableRoof, ringWalls, windowWithSill,
} from '@elmhood/town-kit';

type UV = [number, number];
const C = {
    brick: new Color('#8a4a37'), fascia: new Color('#26262a'), slate: new Color('#4b423d'), brown: new Color('#3f2d24'),
    yellow: new Color('#f3cd95'), trim: new Color('#f3eee2'), white: new Color('#f1f0ec'), plinth: new Color('#8e8a83'), edge: new Color('#6b2a24'), black: new Color('#1e1f21'), teal: new Color('#2f6f73'), orange: new Color('#d9812f'),
    green: new Color('#4a6b35'), tile: new Color('#b5563a'), stone: new Color('#77736b'), red: new Color('#6f2a22'),
    annex: new Color('#dedbd1'), roof: new Color('#6f7275'), awning: new Color('#33353a'), dark: new Color('#2a2523'),
};
/** Where the yard's houses stand: u0, u1, v0, v1. */
export const YARD = { street: -10.2, block: -12, low: [-37.05, -18.5, -10.2, -0.3], wing: [-18.5, -8.95, -10.2, -0.35], green: [8.32, 15.27, -0.6, 23.84] } as const;

const rect = ([u0, u1, v0, v1]: readonly number[]): UV[] => [[u1!, v0!], [u0!, v0!], [u0!, v1!], [u1!, v1!]];
/** The wall of a house that faces (nu, nv). */
const facing = <W extends Wall>(walls: W[], nu: number, nv: number) => walls.reduce((b, w) => (w.nu * nu + w.nv * nv > b.nu * nu + b.nv * nv + 1e-3 ? w : b));

/** A dormer with a small gable of its own on the slope over a wall: `a` its middle, `e` the eaves, `k` the slope. */
export function gabledDormer(m: MeshBuilder, f: LocalFrame, w: Wall, a: number, e: number, k: number, white: Color, tile: Color, win: WindowOptions) {
    const d = boxDormer(m, f, w, a, 1.6, e + 0.15, 1.5, k, 0.5, white, tile);
    d.window(0.8, e + 0.35, 1.0, 1.0, win);
    d.done();
    // its gable roof, running back into the main slope
    const y1 = e + 1.62, y2 = e + 2.35, o0 = -0.32, o1 = -(0.5 + (y2 - e) / k + 0.2);
    for (const s of [-1, 1]) {
        const q = [w.at(a + s * 0.95, y1, o0), w.at(a, y2, o0), w.at(a, y2, o1), w.at(a + s * 0.95, y1, o1)] as const;
        m.quad(q[0], q[1], q[2], q[3], tile, [0, 1, 0]);
        m.quad(q[3], q[2], q[1], q[0], tile, [0, 1, 0]);
    }
    m.tri(w.at(a - 0.8, e + 1.65, -0.5), w.at(a + 0.8, e + 1.65, -0.5), w.at(a, e + 2.3, -0.5), white, w.n);
}

export type Yard = {
    m: MeshBuilder; f: LocalFrame; signs: Signs; low: number;
    /** the ground at a place, over the building's base */
    ground: (u: number, v: number) => number;
};

/** A house's own clad walls, and the ground at one of them. */
const houseOf = ({ m, f, ground }: Yard, ring: UV[]) => {
    const walls = ringWalls(m, f, ring).map((w) => new CladWall(m, f, w.ou, w.ov, w.tu, w.tv, w.nu, w.nv, w.len));
    return { walls, side: (nu: number, nv: number) => facing(walls, nu, nv), gy: (w: Wall, a: number) => ground(...w.uv(a, 0.6)) };
};

/** The low brick house beside Coop: five windows, a door, a dark fascia, a roof of dark tiles. */
export function brickHouse(c: Yard) {
    const { m, f, low } = c, [u0, u1, v0, v1] = YARD.low, { walls, side } = houseOf(c, rect(YARD.low)), g = c.ground(-28, 1), e = g + 2.8, W = (v1 - v0) / 2;
    for (const w of walls) w.brick(0, w.len, low, e, C.brick);
    const w = side(0, 1);
    const win: WindowOptions = { casing: C.brown, sash: C.brown, casingW: 0.07, transom: null, sashes: 1, crown: false, recess: 0.12 };
    // (a runs from Coop to the yellow wing)
    for (let k = 0; k < 5; k++) windowWithSill(w, w.len - 5 - k * 2.75, g + 1, 1.1, 1.3, win, C.brown);
    w.door(w.len - 1.9, g + 0.08, 1, 2.1, { colour: C.brown, casing: C.brown, casingW: 0.07, glazed: 0.3, sash: C.brown, crown: false });
    gableRoof(m, f.sub((u0 + u1) / 2, (v0 + v1) / 2, 0), { u0: (u0 - u1) / 2, u1: (u1 - u0) / 2, W, eave: e, ridge: e + 2.5, over: 0.4, gableOver: [0.08, 0.08], thick: 0.34, colour: C.slate, under: C.fascia, fascia: C.fascia });
    chimney(m, f, u1 - 3.2, v1 - W, e + 1.9, e + 3.3, C.fascia, 1);
    for (const q of walls) q.done();
}

/** The cream house's wing: a nearly blank end with a board and Coop's parking sign, a terrace on top. */
export function wing(c: Yard) {
    const { m, f, low, signs } = c, { walls, side } = houseOf(c, rect(YARD.wing)), g = c.ground(-14, 1), top = g + 7;
    for (const w of walls) { w.plain(0, w.len, g + 0.3, top, C.yellow); w.plain(0, w.len, low, g + 0.3, C.plinth); }
    flatRoof(m, f, rect(YARD.wing), top, 0.12, 0.25, C.roof, C.edge, C.edge);
    for (const w of [side(0, 1), side(1, 0), side(-1, 0)]) barRail(w, 0.1, w.len - 0.1, top + 0.25, 1, -0.1, C.black, 0.16);
    const w = side(0, 1), win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 1, crown: false, recess: 0.12 };
    windowWithSill(w, 2.6, g + 5.2, 0.8, 1, win, C.trim);
    // the board and the sign, to the right as one stands before them
    const R = w.len - 4.7;
    w.block(R + 1.1, R + 3.6, g + 3.3, g + 6.3, 0, 0.06, C.teal);
    w.block(R + 1.9, R + 2.8, g + 3.5, g + 5.6, 0.06, 0.075, C.black);
    for (const [a, h] of [[1.6, 4.3], [3.1, 5], [2.9, 3.7]] as const) w.block(R + a - 0.18, R + a + 0.18, g + h, g + h + 0.36, 0.06, 0.09, C.orange);
    signs.add([w.at(R + 0.85, g + 1.55, 0.05), w.at(R + 3.85, g + 1.55, 0.05)], 1.5, { bg: '#1b1c1d', fg: '#ffffff', weight: '700', lines: [{ text: 'coop' }, { text: 'P  Parkering 1 timma' }, { text: 'för Coop kunder' }] });
    for (const q of walls) q.done();
}

/** The cream house's front towards the yard, on its own wall `w`: `at(u)` how far along it a place is, `e` its eaves. */
export function yardFront(c: Yard, w: Wall, at: (u: number) => number, y: (h: number) => number) {
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.14 });
    windowWithSill(w, at(-7), y(3.9), 2.1, 1.35, win(3), C.trim);
    for (const u of [-3.8, -1, 1.8]) windowWithSill(w, at(u), y(3.9), 1.25, 1.35, win(2), C.trim);
    // the balcony, its glazed doors and the small window by it
    const b = at(5);
    w.door(b, y(3.35), 2.2, 2.1, { colour: C.white, casing: C.white, casingW: 0.08, double: true, glazed: 0.9, sash: C.white, crown: false });
    w.block(b - 1.4, b + 1.4, y(3.14), y(3.28), 0, 1.1, C.trim);
    barRail(w, b - 1.38, b + 1.38, y(3.28), 1, 1.06, C.black, 0.12);
    for (const s of [-1.38, 1.38]) w.block(b + s - 0.02, b + s + 0.02, y(4.24), y(4.28), 0, 1.06, C.black);
    windowWithSill(w, at(7.3), y(4.1), 0.6, 0.9, win(1), C.trim);
    // the ground floor: windows under dark awnings, a white canopy, the door under the balcony, a wide dark opening
    for (const u of [-7, -3.8]) {
        w.window(at(u), y(0.9), 2, 1.5, { ...win(1), casing: C.black, sash: C.black });
        w.block(at(u) - 1.15, at(u) + 1.15, y(2.5), y(2.75), 0, 0.9, C.awning);
    }
    w.block(at(0.6) - 1.5, at(0.6) + 1.5, y(2.6), y(2.72), 0, 1.4, C.white);
    w.door(at(0.6), y(0.05), 1, 2.1, { colour: C.dark, casing: C.trim, glazed: 0.6, sash: C.dark, crown: false });
    w.door(at(4.4), y(0.05), 1, 2.1, { colour: C.dark, casing: C.trim, glazed: 0.3, sash: C.dark, crown: false });
    w.block(at(7.05) - 1, at(7.05) + 1, y(0), y(2.3), 0, 0.03, C.dark);
}

/** The hairdresser's: a low green house of standing boards along the car park, its gable at Hantverksgatan. */
export function greenHouse(c: Yard) {
    const { m, f, low, signs } = c, [u0, u1, v0, v1] = YARD.green, { walls, side } = houseOf(c, rect(YARD.green)), g = Math.max(c.ground(u0, v1 + 0.6), c.ground(u0, v0)), base = g + 0.35, e = g + 3, ridge = g + 6.3, W = (u1 - u0) / 2;
    for (const w of walls) {
        w.plain(0, w.len, low, base, C.stone);
        w.timber(0, w.len, base, e, C.green);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, base, e, 0, 0.03, C.white);
    }
    for (const w of [side(0, 1), side(0, -1)]) {
        w.timber(0, w.len, e, e, C.green);
        w.tri([0, e], [w.len, e], [w.len / 2, ridge], C.green);
    }
    gableRoof(m, f.sub((u0 + u1) / 2, (v0 + v1) / 2, Math.PI / 2), { u0: -(v1 - v0) / 2, u1: (v1 - v0) / 2, W, eave: e, ridge, over: 0.4, gableOver: [0.08, 0.35], thick: 0.16, colour: C.tile, under: C.white, fascia: C.white });
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.red, casingW: 0.1, transom: null, sashes, crown: false, recess: 0.08 });
    // towards the car park: strips between the boards, four windows in the middle and the east
    const n = side(-1, 0), along = (v: number) => (v - n.ov) / n.tv;
    for (const v of [19.5, 14.5, 9.5, 4.5]) n.block(along(v) - 0.06, along(v) + 0.06, base, e, 0, 0.03, C.white);
    for (const v of [12, 8, 5.6, 1.8]) windowWithSill(n, along(v), g + 1.1, 1.1, 1.3, win(2), C.white);
    downpipe(n, along(23.4), g, e, C.black);
    // the gable: the door between two shop windows, a white board across, the sign
    const w = side(0, 1), mid = w.len / 2;
    w.door(mid, base - 0.1, 1, 2.1, { colour: C.red, casing: C.white, casingW: 0.1, glazed: 0.5, sash: C.red, crown: false });
    for (const s of [-1, 1]) windowWithSill(w, mid + s * 2, g + 0.8, 1.7, 1.6, win(1), C.white);
    w.block(0.14, w.len - 0.14, e - 0.1, e + 0.06, 0, 0.04, C.white);
    w.block(mid + 2.96, mid + 3, g + 2.35, g + 2.85, 0.06, 0.96, C.white);
    for (const [o0, o1, a] of [[0.1, 0.92, mid + 3.01], [0.92, 0.1, mid + 2.95]] as const) signs.add([w.at(a, g + 2.42, o0), w.at(a, g + 2.42, o1)], 0.36, { bg: '#f1f0ec', fg: '#1f4f9c', weight: '700', lines: [{ text: 'Frisör' }] });
    for (const q of walls) q.done();
}

/** The low annexes: off-white, three dark windows and a cooler towards the car park. */
export function annexes(c: Yard) {
    const { m, f, low } = c, B = YARD.block, S = YARD.street;
    const ring = ([[8.32, -0.62], [8.28, S], [21.59, S], [21.59, B], [29.93, B], [29.95, -15.63], [33.82, -15.64], [33.88, -6.29], [37.11, -6.31], [37.17, 2.31], [26.09, 2.37], [26.12, 7.78], [15.29, 7.84], [15.29, -0.62]] as UV[]).reverse();
    const { walls, side } = houseOf(c, ring), g = c.ground(8, -5), top = g + 3.1;
    for (const w of walls) { w.plain(0, w.len, g + 0.25, top, C.annex); w.plain(0, w.len, low, g + 0.25, C.plinth); }
    flatRoof(m, f, ring, top, 0.1, 0.18, C.roof, C.trim, C.trim);
    const w = side(-1, 0), win: WindowOptions = { casing: C.trim, sash: C.dark, casingW: 0.07, transom: null, sashes: 1, crown: false, recess: 0.1 };
    for (const a of [2, 4.6, 7.2]) windowWithSill(w, a, g + 1, 1.2, 1.1, win, C.trim);
    w.block(8.4, 9.2, g + 2.1, g + 2.7, 0, 0.3, C.white);
    for (const q of walls) q.done();
    frameBox(m, f, 24, 25.6, -6, -4.6, top + 0.1, top + 0.9, C.roof);
}
