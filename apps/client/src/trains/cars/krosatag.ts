// Krösatåg: X11 (ASEA), two cars, 49.9 m over the couplers. What it is made from and what is
// guessed: refs.md. Its colours (and the windscreens) are the shader's: `krosatag` in material.ts.
import { CarBuilder, HEAD, KROSATAG, MARK, NUMBER, PAINT, SIGN, STRIPES, TAIL, surface, type V3 } from './build.ts';
import { ROW, aspect, uvOf } from './atlas.ts';
import { DARK, LABEL, RELEASE, UNDER, bellows, bogie, fittings, doorway, endWall, hull, onSide, pantograph, widthAt, type Door, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const WHITE = '#e4e6e3', YELLOW = '#f3b41f', RED = '#c8332e';
const paint = surface(WHITE, PAINT, KROSATAG), white = surface(WHITE), grey = surface('#5d6066'), yellow = surface(YELLOW), red = surface(RED), orange = surface('#e2672a');
const box = surface('#54575c'), dark = surface('#33363a'), grille = surface('#9c7012'), shade = surface('#d3981a'), edge = surface('#8b8f90'), chrome = surface('#c9ccce'), glow = surface('#e8eaea', HEAD), tail = surface('#6a1512', TAIL);

export const SECTION: [number, number][] = [[1.5, 0.92], [1.54, 1.14], [1.54, 3.08], [1.52, 3.22], [1.34, 3.52], [0.85, 3.74], [0, 3.82]];
const LO = 2.12, HI = 2.99;
export const LEN = 24.934;
const PIVOT = 8.75, L = LEN / 2, JOINT = 0.18;
/** The front is this far behind the buffers' faces. */
const BUFFER = 0.62;
const NOSE = L - BUFFER;
export const REAR = -L + JOINT;
/** x of a place so far behind the front. */
export const at = (d: number) => NOSE - d;
/** Behind this the sides are straight and the roof is whole. */
const CAB = at(1.4);

const win = (d: number, w = 1.08): Win => ({ x: at(d), w, lo: LO, hi: HI });
const door = (d: number): Door => ({ x: at(d), w: 1.4, sill: 1.08, head: 3.05 });
/** Its doorways and windows, the same in both cars and on both sides. */
export const DOORS = [door(6.4), door(19.6)], WINS = [win(4.5, 1.14), ...Array.from({ length: 7 }, (_, i) => win(8.16 + i * 1.64)), win(21.18, 0.94), win(22.5, 0.94)];
export const LEAF_WINDOW = { lo: 1.98, hi: 2.88, w: 0.34 };
const leaf = { paint: yellow, ...LEAF_WINDOW };

/** How far back the front's middle is at height y: upright below, the windscreens lean. */
const BACK: [number, number][] = [[0.7, 0.1], [0.92, 0], [1.14, 0], [2.2, 0], [2.36, 0.06], [3.2, 0.6], [3.52, 0.8], [3.74, 1.05], [3.82, 1.3]];
function back(y: number): number {
    for (let i = 0; i + 1 < BACK.length; i++) if (y <= BACK[i + 1]![0]) { const [a, p] = BACK[i]!, [b, q] = BACK[i + 1]!; return p + (q - p) * Math.max(0, (y - a) / (b - a)); }
    return BACK.at(-1)![1];
}
/** The front from above: how far out (of half the width) and how far back, from its middle round the corner. */
const PLAN: [number, number][] = [[0, 0], [0.4, 0.02], [0.75, 0.07], [0.88, 0.12], [0.96, 0.22], [1, 0.42]];
const FAR_PLAN = [PLAN[0]!, PLAN[2]!, PLAN[4]!, PLAN[5]!];
/** The front's surface at (y, z). */
function onFront(y: number, z: number, up = 0.012): V3 {
    const f = Math.abs(z) / widthAt(SECTION, y);
    let d = PLAN.at(-1)![1];
    for (let i = 0; i + 1 < PLAN.length; i++) if (f <= PLAN[i + 1]![0]) { const [a, p] = PLAN[i]!, [b, q] = PLAN[i + 1]!; d = p + (q - p) * (f - a) / (b - a); break; }
    return [at(back(y) + d) + up, y, z];
}

/** A hood on the roof: yellow, its ends aslant, gratings along its sides. */
function hood(b: CarBuilder, d0: number, d1: number) {
    const x0 = at(d1), x1 = at(d0), y0 = 3.5, y1 = 3.94, z = 1.22, t = 0.34;
    b.into = 'both';
    b.quad([x0 + t, y1, -z + 0.14], [x1 - t, y1, -z + 0.14], [x1 - t, y1, z - 0.14], [x0 + t, y1, z - 0.14], yellow, [0, 1, 0]);
    b.quad([x1, y0, -z], [x1, y0, z], [x1 - t, y1, z - 0.14], [x1 - t, y1, -z + 0.14], shade, [1, 0.8, 0]);
    b.quad([x0, y0, -z], [x0, y0, z], [x0 + t, y1, z - 0.14], [x0 + t, y1, -z + 0.14], shade, [-1, 0.8, 0]);
    for (const s of [-1, 1]) {
        b.into = 'both';
        b.quad([x0, y0, s * z], [x1, y0, s * z], [x1 - t, y1, s * (z - 0.14)], [x0 + t, y1, s * (z - 0.14)], yellow, [0, 0.3, s]);
        b.into = 'near';
        const a = x0 + t + 0.04, c = x1 - t - 0.04, n = Math.round((c - a) / 0.16), w = (c - a) / n, on = (y: number) => s * (z - 0.14 * (y - y0) / (y1 - y0) + 0.008);
        for (let i = 0; i < n; i++) b.quad([a + i * w, 3.6, on(3.6)], [a + (i + 0.5) * w, 3.6, on(3.6)], [a + (i + 0.5) * w, 3.88, on(3.88)], [a + i * w, 3.88, on(3.88)], grille, [0, 0.3, s]);
    }
    b.into = 'both';
}

function front(b: CarBuilder) {
    // its skin: rows up, round the corner from the middle to the side, and back to where the sides begin
    const skin = (ys: number[], plan: [number, number][]) => {
        for (let i = 0; i + 1 < ys.length; i++) for (const side of [1, -1]) {
            const row = (y: number): V3[] => {
                const w = widthAt(SECTION, Math.max(y, 0.92));
                return [...plan.map(([f, d]): V3 => [Math.max(at(back(y) + d), CAB), y, side * w * f]), [CAB, Math.max(y, 0.92), side * w]];
            };
            const p = row(ys[i]!), q = row(ys[i + 1]!);
            for (let j = 0; j + 1 < p.length; j++) b.quad(p[j]!, p[j + 1]!, q[j + 1]!, q[j]!, paint, [1, ys[i]! > 3.4 ? 2 : 0.3, side * (j === p.length - 2 ? 9 : 0.3)]);
        }
        b.quad([at(0.5), 0.7, -1.45], [at(0.5), 0.7, 1.45], [CAB, 0.92, 1.5], [CAB, 0.92, -1.5], UNDER, [0, -1, 0]);
    };
    b.into = 'near'; skin([0.7, 0.92, 1.14, 1.7, 2.2, 2.36, 2.78, 3.08, 3.22, 3.36, 3.52, 3.64, 3.74, 3.82], PLAN);
    b.into = 'far'; skin([0.7, 0.92, 1.14, 2.2, 2.36, 3.22, 3.52, 3.74, 3.82], FAR_PLAN);

    // the box on the roof's front edge: two lamps, the display under them, its sides running back into the roof
    const bx = at(0.62), by = 3.2, bt = 3.84, bz = 0.46;
    b.into = 'both';
    b.quad([bx, by, -bz], [bx, by, bz], [bx - 0.1, bt, bz], [bx - 0.1, bt, -bz], box, [1, 0.1, 0]);
    b.quad([bx - 0.1, bt, -bz], [bx - 0.1, bt, bz], [bx - 0.62, bt, bz], [bx - 0.62, bt, -bz], box, [0, 1, 0]);
    for (const s of [-1, 1]) b.quad([bx, by, s * bz], [bx - 0.1, bt, s * bz], [bx - 0.62, bt, s * bz], [bx - 0.62, by, s * bz], box, [0, 0, s]);
    b.quad([bx, by, -bz], [bx, by, bz], [bx - 0.3, by, bz], [bx - 0.3, by, -bz], DARK, [0, -1, 0]);
    const face = (y: number, up: number) => bx - 0.1 * (y - by) / (bt - by) + up;
    const pane = (y0: number, y1: number, z: number, up: number, s = DARK) => b.quad([face(y0, up), y0, -z], [face(y0, up), y0, z], [face(y1, up), y1, z], [face(y1, up), y1, -z], s, [1, 0, 0]);
    b.into = 'near';
    pane(3.26, 3.5, 0.4, 0.008);
    // (seen from in front, the train's right side is on the left; names are short: the middle of the row)
    const cut = 0.2 * (ROW.sign[1] - ROW.sign[0]);
    b.sheet([[face(3.3, 0.014), 3.3, 0.37], [face(3.3, 0.014), 3.3, -0.37], [face(3.46, 0.014), 3.46, -0.37], [face(3.46, 0.014), 3.46, 0.37]], [ROW.sign[0] + cut, 0, ROW.sign[1] - cut, 1], surface('#000000', SIGN, KROSATAG), [1, 0, 0]);
    for (const z of [-0.15, 0.15]) { b.cylinder('x', face(3.66, 0.02), 3.66, z, 0.135, 0.05, 12, chrome); b.cylinder('x', face(3.66, 0.074), 3.66, z, 0.11, 0.004, 12, glow); }
    b.into = 'far';
    for (const z of [-0.15, 0.15]) b.quad([face(3.55, 0.03), 3.55, z - 0.11], [face(3.55, 0.03), 3.55, z + 0.11], [face(3.77, 0.03), 3.77, z + 0.11], [face(3.77, 0.03), 3.77, z - 0.11], glow, [1, 0, 0]);

    // the lamps low at the corners: a white one and, beside it, a small red one
    for (const z of [-1.12, 1.12]) {
        const x = onFront(1.6, z, 0)[0];
        b.into = 'near';
        b.cylinder('x', x - 0.02, 1.6, z, 0.17, 0.13, 14, white, chrome);
        b.cylinder('x', x + 0.112, 1.6, z, 0.125, 0.004, 12, glow);
        b.cylinder('x', x + 0.03, 1.6, z * 0.76, 0.055, 0.05, 8, dark, tail);
        b.into = 'far';
        b.box(x, x + 0.1, 1.46, 1.74, z - 0.14, z + 0.14, glow, 'r');
        b.box(x, x + 0.08, 1.55, 1.65, z * 0.76 - 0.05, z * 0.76 + 0.05, tail, 'r');
    }
    // the number on both sides over the name
    b.into = 'near';
    const wrap = (z0: number, z1: number, y0: number, y1: number, uv: [number, number, number, number], kind: number, n: number) => {
        for (let i = 0; i < n; i++) {
            const f = i / n, g = (i + 1) / n, za = z0 + (z1 - z0) * f, zb = z0 + (z1 - z0) * g, ua = uv[0] + (uv[2] - uv[0]) * f, ub = uv[0] + (uv[2] - uv[0]) * g;
            b.sheet([onFront(y0, za), onFront(y0, zb), onFront(y1, zb), onFront(y1, za)], [ua, uv[1], ub, uv[3]], { ...paint, kind }, [1, 0, 0]);
        }
    };
    const number: [number, number, number, number] = [ROW.number[0], 0, ROW.number[1], 1];
    wrap(1.2, 0.68, 1.95, 2.145, number, NUMBER, 2);
    wrap(-0.68, -1.2, 1.95, 2.145, number, NUMBER, 2);
    const h = 0.17, w = h * aspect('krosatagen') / 2;
    wrap(w, -w, 1.76, 1.76 + h, uvOf('krosatagen'), MARK, 8);
    // wipers and the bars under the windscreens
    for (const z of [-0.45, 0.45]) {
        b.beam(onFront(2.28, z * 0.6, 0.03), onFront(2.95, z * 1.25, 0.03), 0.016, DARK);
        b.beam(onFront(2.27, z * 1.5, 0.06), onFront(2.27, z * 2.5, 0.06), 0.014, yellow);
    }
    for (const z of [-1.36, 1.36]) b.beam(onFront(1.75, z, 0.05), onFront(2.12, z, 0.05), 0.014, white);

    // the buffer beam, the buffers, the coupler with its striped plate and the plough
    b.into = 'both';
    const face2 = at(0) - 0.02;
    b.box(face2 - 0.2, face2 + 0.16, 0.8, 1.13, -1.28, 1.28, red, 'r');
    for (const z of [-0.88, 0.88]) {
        b.into = 'near';
        b.cylinder('x', face2 + 0.36, 1.02, z, 0.11, 0.24, 10, red);
        b.cylinder('x', L - 0.03, 1.02, z, 0.2, 0.03, 14, red, surface('#dd5a50'));
        b.into = 'far';
        b.box(face2, L, 0.86, 1.18, z - 0.14, z + 0.14, red, 'r');
    }
    b.into = 'both';
    b.box(face2, L - 0.02, 0.88, 1.2, -0.3, 0.3, dark, 'r');
    b.into = 'near';
    b.quad([L - 0.015, 0.93, -0.28], [L - 0.015, 0.93, 0.28], [L - 0.015, 1.24, 0.28], [L - 0.015, 1.24, -0.28], surface('#f0c020', STRIPES), [1, 0, 0]);
    b.box(L - 0.4, L - 0.02, 1.2, 1.24, -0.28, 0.28, red, 'rb');
    for (const z of [-0.42, 0.42]) b.beam([face2 + 0.1, 0.9, z], [face2 + 0.02, 0.45, z * 1.3], 0.022, dark);
    b.into = 'both';
    const plough = (z0: number, z1: number, x0: number, x1: number) => b.quad([x0, 0.17, z0], [x1, 0.17, z1], [x1 - 0.12, 0.52, z1], [x0 - 0.12, 0.52, z0], red, [1, 0.2, (z0 + z1) * 0.2]);
    plough(-0.7, 0.7, at(0.12), at(0.12)); plough(0.7, 1.3, at(0.12), at(0.75)); plough(-1.3, -0.7, at(0.75), at(0.12));

    // the driver's side window, behind a red mirror
    b.into = 'near';
    for (const side of [1, -1]) {
        const z = (y: number) => side * (widthAt(SECTION, y) + 0.012), x0 = at(1.36), x1 = at(0.98), p = { u: (x0 + x1) / 2, v: 2.56, hw: (x1 - x0) / 2, hh: 0.42, cab: true };
        b.glass([[x0, 2.14, z(2.14)], [x1, 2.14, z(2.14)], [x1, 2.98, z(2.98)], [x0, 2.98, z(2.98)]], (q) => [q[0], q[1]], p, white, [0, 0, side]);
        const m0 = side * 1.57, m1 = side * 1.72;
        b.box(at(1.24), at(0.98), 2.36, 2.88, Math.min(m0, m1), Math.max(m0, m1), red);
        b.box(at(1.2), at(1.02), 3.06, 3.2, Math.min(side * 1.5, side * 1.6), Math.max(side * 1.5, side * 1.6), dark);
    }
}

function car(panto: boolean): CarModel {
    const b = new CarBuilder();
    b.nose = NOSE;
    const doors = DOORS, wins = WINS;
    const inner = panto ? yellow : orange;
    const shut = (x: number, y: number) => y > leaf.lo && y < leaf.hi ? surface('#4b3a18') : x > 0 ? yellow : inner;
    // (what is round a window is plain grey: the shader knows a pane by its own measures, not by its place on the car)
    const coat = (x: number, y: number) => y > LO && y < HI && wins.some((w) => Math.abs(x - w.x) < w.w / 2) ? grey : paint;
    hull(b, { x0: REAR, x1: CAB, section: SECTION, doors, wins, paint: coat, far: { door: shut, rows: [1.14, 3.22, 3.52] } });
    endWall(b, REAR, -1, SECTION, grey, { z: 0.42, lo: 1.08, hi: 3.1 });
    bellows(b, REAR, -L, 0.62, 1.1, 3.25);
    doorway(b, doors[0]!, SECTION, leaf);
    doorway(b, doors[1]!, SECTION, { ...leaf, paint: inner });
    front(b);

    b.into = 'near';
    const h = 0.34, w = h * aspect('krosatagen'), mid = at(13.3);
    for (const side of [1, -1]) {
        // the driver's door: its edges, its window, the rails beside it
        const line = (d0: number, d1: number, y0: number, y1: number) => onSide(b, SECTION, side, at(d1), at(d0), y0, y1, 0.008, edge);
        line(1.43, 1.45, 1.16, 3.04); line(2.15, 2.17, 1.16, 3.04); line(1.43, 2.17, 3.04, 3.06); line(1.43, 2.17, 1.15, 1.17);
        const z = (y: number) => side * (widthAt(SECTION, y) + 0.012), p = { u: at(1.8), v: 2.5, hw: 0.21, hh: 0.43, cab: true };
        b.glass([[p.u - 0.21, 2.07, z(2.07)], [p.u + 0.21, 2.07, z(2.07)], [p.u + 0.21, 2.93, z(2.93)], [p.u - 0.21, 2.93, z(2.93)]], (q) => [q[0], q[1]], p, white, [0, 0, side]);
        for (const d of [1.36, 2.25]) b.beam([at(d), 1.2, z(2) + side * 0.03], [at(d), 2.1, z(2) + side * 0.03], 0.016, chrome);
        onSide(b, SECTION, side, mid - w / 2, mid + w / 2, 1.44, 1.44 + h, 0.012, { ...paint, kind: MARK }, uvOf('krosatagen'));
        // a step under each door
        for (const q of doors) b.box(q.x - 0.72, q.x + 0.72, 0.62, 0.92, Math.min(side * 1.2, side * 1.5), Math.max(side * 1.2, side * 1.5), UNDER, 't');
    }
    fittings(b, SECTION, paint, doors.flatMap((d): [number, number, number][] => [[RELEASE, d.x + 0.78, 1.72], [LABEL, d.x + 0.78, 1.52]]), { at: [8.98, 12.26, 15.54, 21.84].map(at), y0: 2.05, y1: 3.07 });
    // what hangs under the floor
    b.into = 'both';
    for (const [d0, d1, y] of [[7.4, 9.3, 0.36], [9.6, 12.6, 0.42], [13.0, 14.4, 0.5], [14.7, 18.6, 0.38]] as const) b.box(at(d1), at(d0), y, 0.92, -1.32, 1.32, d1 > 12 && d1 < 13 ? dark : UNDER, 't');

    // the roof
    for (const [d0, d1] of panto ? [[2.4, 4.3], [4.6, 6.7], [9.0, 11.2], [18.2, 20.6]] : [[4.7, 6.8], [11.2, 13.4], [16.4, 19.2]]) hood(b, d0!, d1!);
    b.into = 'both';
    if (panto) { b.box(at(17.9), at(16.9), 3.78, 4.1, -0.5, 0.5, dark, 'b'); b.box(at(13.2), at(12.0), 3.78, 4.08, -0.55, 0.55, dark, 'b'); pantograph(b, at(15), 3.82, 1, '#8c3a34'); }
    else b.box(at(4.2), at(1.75), 3.74, 4.12, -0.75, 0.75, dark, 'b');
    b.into = 'near';
    for (const d of panto ? [8, 21.8] : [8.6, 15, 21]) b.cylinder('x', at(d), 3.86, 0, 0.2, 0.18, 8, dark);

    bogie(b, PIVOT, false); bogie(b, -PIVOT, true);
    return { geo: b.geometry(), len: LEN, front: PIVOT, rear: -PIVOT, cab: true, doors, width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 4.0 } };
}

export const krosatag = { plain: () => car(false), panto: () => car(true) };
