// Öresundståg: X31K / X32K (Bombardier Contessa), three cars, 78.9 m, in the colours they have had
// since they were done up (from 2020). What it is made from and what is guessed: refs.md.
import { CarBuilder, HEAD, MARK, NUMBER, RIBS, SIGN, TAIL, surface, type Surface, type V3 } from './build.ts';
import { ROW, aspect, uvOf, type Mark } from './atlas.ts';
import { DARK, LABEL, LID, RELEASE, UNDER, bellows, bogie, fittings, doorway, endWall, hull, onSide as sideOf, pantograph, widthAt, type Door, type LeafLook, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const grey = surface('#cfd2d6'), band = surface('#53575c'), dark = surface('#43464b'), skirt = surface('#4b4e53'), roof = surface('#9b9fa4'), red = surface('#e8452f');
const ribs = surface('#6f7276', RIBS), rubber = surface('#29282a'), shoulder = surface('#3a383a'), rubberIn = surface('#1b1c1f'), gloss = surface('#101114'), hatch = surface('#b9bdc1'), hvac = surface('#8f989f');

export const SECTION: [number, number][] = [[1.3, 0.42], [1.4, 0.62], [1.47, 0.95], [1.485, 1.4], [1.485, 2.95], [1.44, 3.22], [1.28, 3.5], [1.0, 3.68], [0.62, 3.77], [0, 3.8]];
const SILL = 0.78, HEAD_Y = 2.98, LO = 1.92, HI = 2.82;
export const END = 26.65, MID = 25.6;
const JOINT = 0.36;
const win = (x: number, w: number, lo = LO): Win => ({ x, w, lo, hi: HI });
/** A place so far behind the front, and where the cars' insides end at a joint. */
export const at = (d: number) => END / 2 - d, REAR_END = -END / 2 + JOINT, REAR_MID = -MID / 2 + JOINT;
/** Each car's doorways and windows, the same on both sides; the middle car's are lower between its doors. */
export const END_DOORS: Door[] = [{ x: at(10.1), w: 1.5, sill: SILL, head: HEAD_Y }];
export const END_WINS = [win(at(4.75), 1.9), win(at(6.95), 1.75), win(at(8.45), 0.8), win(at(11.75), 0.85), ...[13.45, 15.45, 17.45, 19.45, 21.45, 23.45, 25.1].map((d, i) => win(at(d), i === 6 ? 1.0 : 1.62))];
export const MID_DOORS: Door[] = [-4.65, 4.65].map((x) => ({ x, w: 1.5, sill: SILL, head: HEAD_Y }));
export const MID_WINS = [...[-11.2, -9.05, -6.9, 6.9, 9.05, 11.2].map((x) => win(x, 1.62)), ...[-2.7, -0.9, 0.9, 2.7].map((x) => win(x, 1.55, 1.5))];
export const LEAF_WINDOW = { lo: 1.35, hi: 2.78, w: 0.5 };
/** The way through from car to car, behind the bellows. */
const WAY = { z: 0.42, lo: 1.18, hi: 3.14 };

function roofOf(b: CarBuilder, x0: number, x1: number, boxes: [number, number][]) {
    b.into = 'both';
    for (const [a, c] of boxes) b.box(a, c, 3.7, 4.0, -0.85, 0.85, hvac, 'b');
    b.into = 'near';
    b.quad([x0, 3.812, -0.6], [x1, 3.812, -0.6], [x1, 3.812, 0.6], [x0, 3.812, 0.6], ribs, [0, 1, 0]);
}
/** A quad lying on the side between two heights, from x0 to x1 as seen. */
const onSide = (side: number, x0: number, x1: number, y0: number, y1: number, up = 0.012): [V3, V3, V3, V3] => {
    const z = (y: number) => side * (widthAt(SECTION, y) + up), l = side > 0 ? Math.min(x0, x1) : Math.max(x0, x1), r = side > 0 ? Math.max(x0, x1) : Math.min(x0, x1);
    return [[l, y0, z(y0)], [r, y0, z(y0)], [r, y1, z(y1)], [l, y1, z(y1)]];
};
function mark(b: CarBuilder, m: Mark, x: number, y: number, h: number, s: Surface = grey, sides: number[] = [1, -1]) {
    const w = h * aspect(m);
    for (const side of sides) sideOf(b, SECTION, side, x - w / 2, x + w / 2, y, y + h, 0.012, { ...s, kind: MARK }, uvOf(m));
}
/** Over a doorway: the display in its dark panel. */
function sign(b: CarBuilder, d: Door, s: Surface) {
    b.into = 'near';
    for (const side of [1, -1]) {
        sideOf(b, SECTION, side, d.x - d.w / 2 - 0.12, d.x + d.w / 2 + 0.12, HEAD_Y, 3.42, 0.008, s);
        sideOf(b, SECTION, side, d.x - 0.72, d.x + 0.72, 3.04, 3.21, 0.014, DARK);
        sideOf(b, SECTION, side, d.x - 0.66, d.x + 0.66, 3.045, 3.205, 0.02, surface('#000000', SIGN), [ROW.sign[0], 0, ROW.sign[1], 1]);
    }
}

/** Two leaves of dark glass; the end cars' have a kinked red line where they meet. */
const leafOf = (paint: Surface, stripe: boolean): LeafLook => ({
    paint, ...LEAF_WINDOW,
    stripe: stripe ? (b, x0, z, side, dir) => {
        if (dir < 0) return;   // on the front leaf: down along the seam, then slanting off from it
        const q = (ya: number, xa: number, yb: number, xb: number, w: number) => b.quad([xa, ya, z(ya)], [xa + w, ya, z(ya)], [xb + w, yb, z(yb)], [xb, yb, z(yb)], red, [0, 0, side]);
        q(0.79, x0 + 0.24, 0.95, x0 + 0.2, 0.1); q(0.95, x0 + 0.2, 1.4, x0 + 0.06, 0.1); q(1.4, x0 + 0.06, 1.6, x0 + 0.04, 0.1); q(1.6, x0 + 0.04, 2.95, x0 + 0.1, 0.1);
    } : undefined,
});

function coat(x: number, y: number, x0: number, x1: number): Surface {
    if (y > 3.6) return roof;
    if (y < 0.95) return skirt;
    if (y > LO && y < HI && x > x0 && x < x1) return band;
    return grey;
}

/** [half width, bottom, top, corner radius] of the rubber nose's outline at a distance behind its face. */
type Ring = { d: number; w: number; lo: number; hi: number; r: number; s: Surface };
const OUTER: Ring[] = [
    { d: 1.02, w: 1.46, lo: 0.98, hi: 3.79, r: 0.42, s: rubber }, { d: 0.95, w: 1.5, lo: 0.95, hi: 3.83, r: 0.45, s: shoulder }, { d: 0.45, w: 1.5, lo: 0.95, hi: 3.83, r: 0.48, s: shoulder },
    { d: 0.16, w: 1.42, lo: 1.02, hi: 3.76, r: 0.5, s: rubber }, { d: 0.02, w: 1.25, lo: 1.15, hi: 3.6, r: 0.45, s: rubber }, { d: 0, w: 1.08, lo: 1.24, hi: 3.49, r: 0.36, s: rubber },
    { d: 0.05, w: 0.92, lo: 1.31, hi: 3.4, r: 0.26, s: rubber }, { d: 0.2, w: 0.8, lo: 1.36, hi: 3.35, r: 0.18, s: rubberIn }, { d: 0.42, w: 0.74, lo: 1.39, hi: 3.33, r: 0.15, s: rubberIn },
];
function outline(x: number, g: Ring, n: number): V3[] {
    const out: V3[] = [];
    for (const [cz, cy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= n; i++) {
        const a = (a0 + i / n) * Math.PI / 2, my = cy > 0 ? g.hi - g.r : g.lo + g.r;
        out.push([x, my + Math.sin(a) * g.r, cz * (g.w - g.r) + Math.cos(a) * g.r]);
    }
    return out;
}

function end(first: boolean): CarModel {
    const b = new CarBuilder(), L = END / 2, cab = L - 0.98, rear = REAR_END, doors = END_DOORS, wins = END_WINS;
    const x1 = at(3.75);
    const paint = (x: number, y: number) => Math.abs(x - doors[0]!.x) < 0.93 && y > 0.5 && y < 3.6 ? dark : coat(x, y, rear, x1);
    hull(b, {
        x0: rear, x1: cab, section: SECTION, doors, wins, wells: [{ x0: at(6.85), x1: at(2.6), y: 0.74 }, { x0: -L + 1.75, x1: -L + 6.05, y: 0.74 }], cuts: [x1, at(9.17), at(11.03)], paint,
        far: { door: (_x, y) => y > 1.35 && y < 2.78 ? gloss : dark, rows: [0.95, 2.95, 3.5, 3.68] },
    });
    endWall(b, rear, -1, SECTION, DARK, WAY);
    bellows(b, rear, -L, 1.32, 0.7, 3.62);
    doorway(b, doors[0]!, SECTION, leafOf(dark, true));
    sign(b, doors[0]!, dark);

    // the rubber ring, which is pressed against the next train's when they run coupled
    const ring = (rings: Ring[], n: number) => {
        for (let i = 0; i + 1 < rings.length; i++) {
            const g = rings[i]!, h = rings[i + 1]!, p = outline(L - g.d, g, n), q = outline(L - h.d, h, n), inner = i >= rings.length - 4;
            for (let k = 0; k < p.length; k++) {
                const m = (k + 1) % p.length, cy = 2.4, oy = p[k]![1] + p[m]![1] - 2 * cy, oz = p[k]![2] + p[m]![2], away = h.w >= g.w && h.d < g.d ? 1 : h.d > g.d ? -1 : 0.6;
                b.quad(p[k]!, p[m]!, q[m]!, q[k]!, g.s, [inner && h.d > g.d ? 0.05 : 1, oy * (inner && h.d > g.d ? -1 : away), oz * (inner && h.d > g.d ? -1 : away)]);
            }
        }
    };
    b.into = 'near'; ring(OUTER, 4);
    b.into = 'far'; ring([OUTER[1]!, OUTER[2]!, OUTER[4]!, OUTER[6]!, OUTER[8]!], 1);
    // the front inside it: the windscreen, and the panel with the number and the lamps
    b.into = 'both';
    const x = L - 0.41;
    b.quad([x, 1.35, -0.78], [x, 1.35, 0.78], [x, 3.37, 0.78], [x, 3.37, -0.78], gloss, [1, 0, 0]);
    b.glass([[x + 0.01, 2.28, 0.7], [x + 0.01, 2.28, -0.7], [x + 0.01, 3.3, -0.7], [x + 0.01, 3.3, 0.7]], (p) => [-p[2], p[1]], { u: 0, v: 2.79, hw: 0.7, hh: 0.51, cab: true }, gloss, [1, 0, 0]);
    b.into = 'near';
    b.sheet([[x + 0.015, 1.84, 0.34], [x + 0.015, 1.84, -0.34], [x + 0.015, 2.09, -0.34], [x + 0.015, 2.09, 0.34]], [ROW.number[0], 0, ROW.number[1], 1], { ...gloss, kind: NUMBER }, [1, 0, 0]);
    const lamp = surface('#b9bcb6', HEAD), tail = surface('#551512', TAIL);
    b.cylinder('x', x + 0.02, 3.2, 0.02, 0.07, 0.02, 10, lamp);
    for (const z of [-0.57, 0.57]) { b.cylinder('x', x + 0.02, 1.72, z, 0.08, 0.02, 10, lamp); b.cylinder('x', x + 0.02, 1.95, z, 0.065, 0.02, 10, tail); }
    b.into = 'far';
    for (const [y, z] of [[3.2, 0.02], [1.72, -0.57], [1.72, 0.57]] as const) b.quad([x + 0.03, y - 0.09, z - 0.09], [x + 0.03, y - 0.09, z + 0.09], [x + 0.03, y + 0.09, z + 0.09], [x + 0.03, y + 0.09, z - 0.09], lamp, [1, 0, 0]);
    for (const z of [-0.57, 0.57]) b.quad([x + 0.03, 1.88, z - 0.07], [x + 0.03, 1.88, z + 0.07], [x + 0.03, 2.02, z + 0.07], [x + 0.03, 2.02, z - 0.07], tail, [1, 0, 0]);
    b.into = 'near';
    b.beam([x + 0.04, 3.28, -0.1], [x + 0.04, 2.75, -0.42], 0.014, DARK);
    // below the rubber: the coupler and the plough
    b.into = 'both';
    b.box(cab - 0.6, L - 0.45, 0.62, 1.1, -1.36, 1.36, UNDER, 'r');
    b.quad([L - 0.62, 0.16, -1.15], [L - 0.62, 0.16, 1.15], [L - 0.44, 0.63, 1.36], [L - 0.44, 0.63, -1.36], skirt, [1, -0.2, 0]);
    b.box(L - 0.5, L - 0.12, 0.74, 1.0, -0.24, 0.24, surface('#6d7073'), 'r');
    b.into = 'near';
    for (const z of [-0.42, 0.42]) b.box(L - 0.5, L - 0.22, 0.72, 1.0, z - 0.14, z + 0.14, surface('#c6c8c5'), 'r');

    // the cab's side window in its dark field, and what is written on the side
    for (const side of [1, -1]) {
        b.quad(...onSide(side, at(2.78), at(1.82), 1.52, 3.02, 0.008), dark, [0, 0, side]);
        const w = { u: at(2.3), v: 2.45, hw: 0.45, hh: 0.54, cab: true };
        b.glass(onSide(side, w.u - w.hw, w.u + w.hw, w.v - w.hh, w.v + w.hh, 0.014), (p) => [p[0], p[1]], w, dark, [0, 0, side]);
    }
    mark(b, 'oresundstag', at(5.6), 1.2, 0.4);
    mark(b, first ? 'firstLine' : 'quietLine', at(6.0), 2.9, 0.15);
    if (first) mark(b, 'first', at(3.3), 2.85, 0.42);
    roofOf(b, rear + 0.3, cab - 0.4, [[at(5.2), at(3.2)], [at(17.5), at(14.5)]]);
    // hatches along the shoulder of the roof
    b.into = 'near';
    for (const side of [1, -1]) for (const d of [6.6, 8.4]) b.quad(...onSide(side, at(d) - 0.7, at(d) + 0.5, 3.27, 3.46, 0.012), hatch, [0, 0.7, side]);
    fittings(b, SECTION, grey, [[LID, at(12.6), 1.13], [LID, at(16.9), 1.13], [LID, at(20.4), 1.13], [LABEL, at(23.2), 1.12]], { at: [at(14.45), at(18.45), at(22.45)], y0: 0.95, y1: 3.22 });
    fittings(b, SECTION, dark, [[RELEASE, at(10.1) + 0.84, 1.72], [LABEL, at(10.1) + 0.84, 1.52]], { at: [], y0: 0, y1: 0 });
    const front = at(4.7), back = -L + 3.9;
    bogie(b, front, false); bogie(b, back, true);
    b.into = 'both';
    b.box(back + 2.2, front - 2.2, 0.28, 0.46, -1.26, 1.26, UNDER, 't');
    return { geo: b.geometry(), len: END, front, rear: back, cab: true, doors, width: SECTION[3]![0], box: { x0: -L, x1: L, y0: 0.16, y1: 3.83 } };
}

/** The middle car: a low floor between its two red doorways. */
function middle(): CarModel {
    const b = new CarBuilder(), L = MID / 2, e = L - JOINT;
    const doors = MID_DOORS, wins = MID_WINS;
    const paint = (x: number, y: number) => {
        const a = Math.abs(x);
        if (y > 3.6) return roof;
        if (Math.abs(a - 4.65) < 0.98) return red;
        if (a < 4.65) return y < 0.62 ? skirt : dark;
        return coat(x, y, -e, e);
    };
    hull(b, {
        x0: -e, x1: e, section: SECTION, doors, wins, wells: [-9.1, 9.1].map((x) => ({ x0: x - 2.15, x1: x + 2.15, y: 0.74 })), cuts: [-5.63, -3.67, 3.67, 5.63], paint,
        far: { door: (_x, y) => y > 1.35 && y < 2.78 ? gloss : red, rows: [0.95, 2.95, 3.5, 3.68] },
    });
    for (const d of [-1, 1] as const) { endWall(b, d * e, d, SECTION, DARK, WAY); bellows(b, d * e, d * L, 1.32, 0.7, 3.62); }
    for (const d of doors) { doorway(b, d, SECTION, leafOf(red, false)); sign(b, d, red); }
    mark(b, 'pictograms', 0, 2.89, 0.42, dark);
    roofOf(b, -e + 0.3, e - 0.3, [[-8.6, -5.2], [1.5, 4.6]]);
    fittings(b, SECTION, grey, [-1, 1].flatMap((s): [number, number, number][] => [[LID, s * 7.2, 1.13], [LABEL, s * 11.4, 1.12]]), { at: [-10.12, -7.97, 7.97, 10.12], y0: 0.95, y1: 3.22 });
    fittings(b, SECTION, red, doors.flatMap((d): [number, number, number][] => [[RELEASE, d.x + 0.86, 1.72], [LABEL, d.x + 0.86, 1.52]]), { at: [], y0: 0, y1: 0 });
    pantograph(b, 9.4, 3.82, -1);
    bogie(b, 9.1, false); bogie(b, -9.1, true);
    b.into = 'both';
    b.box(-6.9, 6.9, 0.28, 0.46, -1.26, 1.26, UNDER, 't');
    return { geo: b.geometry(), len: MID, front: 9.1, rear: -9.1, cab: false, doors, width: SECTION[3]![0], box: { x0: -L, x1: L, y0: 0.2, y1: 3.83 } };
}

export const oresund = { first: () => end(true), second: () => end(false), mid: middle };
