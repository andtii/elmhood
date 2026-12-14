// SJ 3000: X55 (Bombardier Regina), four wide cars of bare steel with a band of dark glass along
// them. What it is made from and what is guessed: refs.md. The windscreen, the lamps and the
// creases of the front are the shader's: `x55` in material.ts.
import { CarBuilder, INSIDE, MARK, NUMBER, PAINT, SIGN, X55, surface, type Surface, type V3 } from './build.ts';
import { ROW, aspect, uvOf } from './atlas.ts';
import { Front, folded, type Section } from './loco.ts';
import { DARK, UNDER, bellows, bogie, doorway, endWall, hull, onSide, pantograph, widthAt, type Door, type LeafLook, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const STEEL = '#8f9395';
const paint = surface(STEEL, PAINT, X55), roof = surface('#a2a6a8'), band = surface('#1d2025', PAINT, X55), edge = surface('#1d1e20');
const skirt = surface('#57575a'), slat = surface('#7a7a7b'), plough = surface('#343538'), black = surface('#17181a'), hatch = surface('#b4b7b8'), slot = surface('#5d6063');

const SECTION: Section = [[1.6, 0.8], [1.69, 1.15], [1.725, 1.6], [1.725, 1.95], [1.7, 2.5], [1.65, 2.95], [1.56, 3.3], [1.41, 3.62], [1.12, 3.83], [0.6, 3.92], [0, 3.95]];
const LO = 1.95, HI = 2.98, JOINT = 0.16;
const END = 26.95, MID = 26.6, PIVOT = 9.5;
/** The coupler reaches this far ahead of the front; the cab's moulding is so long. */
const COUPLER = 0.36, CAB = 3.9;
const NOSE = END / 2 - COUPLER;
/** x of a place so far behind the front. */
const at = (d: number) => NOSE - d;

const win = (x: number, w = 1.75): Win => ({ x, w, lo: LO + 0.03, hi: HI - 0.03 });
const door = (x: number): Door => ({ x, w: 1.3, sill: 0.86, head: 3.14 });
const leaf: LeafLook = { paint, lo: 1.8, hi: 2.95, w: 0.42, wall: surface('#a67c58', INSIDE) };
const shut = (_x: number, y: number) => y > leaf.lo && y < leaf.hi ? band : paint;

const BACK: [number, number][] = [[0.2, 0.95], [0.5, 0.8], [0.8, 0.3], [1.25, 0], [2.1, 0.3], [3.3, 1.15], [3.52, 1.36], [3.72, 1.75], [3.86, 2.35], [3.92, 2.9], [3.95, 3.4]];
const PLAN: [number, number][] = [[0, 0], [0.5, 0.03], [0.62, 0.09], [0.74, 0.26], [0.85, 0.62], [0.93, 1.1], [0.98, 1.7], [1, 2.4]];
const FAR_PLAN = [0, 2, 4, 5, 7].map((i) => PLAN[i]!);
const front = new Front(NOSE, at(CAB), SECTION, BACK, PLAN);
/** Under the chin, as far as the bogie. */
const low = new Front(NOSE, at(2.6), [[1.3, 0.2], [1.5, 0.55], [1.6, 0.8]], BACK, PLAN);

/** What every car has: the skirt between its bogies, its bogies, the joints, hatches on the roof. */
function below(b: CarBuilder, L: number, pivots: [number, number], ends: (1 | -1)[], hatches: number[]) {
    const x0 = pivots[1] + 2.1, x1 = pivots[0] - 2.1;
    for (const s of [1, -1]) {
        b.into = 'both';
        b.quad([x0, 0.8, s * 1.6], [x1, 0.8, s * 1.6], [x1 - 0.3, 0.32, s * 1.46], [x0 + 0.3, 0.32, s * 1.46], skirt, [0, -0.2, s]);
        b.into = 'near';
        for (let x = x0 + 1.2; x < x1 - 1; x += 1.3) b.quad([x, 0.74, s * 1.591], [x + 0.4, 0.74, s * 1.591], [x + 0.6, 0.4, s * 1.492], [x + 0.2, 0.4, s * 1.492], slat, [0, -0.2, s]);
        // gratings in the roof's shoulder, three slots each
        for (const x of hatches) {
            onSide(b, SECTION, s, x - 0.75, x + 0.75, 3.36, 3.7, 0.012, hatch);
            for (const u of [-0.48, 0, 0.48]) onSide(b, SECTION, s, x + u - 0.19, x + u + 0.19, 3.42, 3.64, 0.02, slot);
        }
    }
    b.into = 'both';
    b.quad([x0 + 0.3, 0.32, -1.46], [x1 - 0.3, 0.32, -1.46], [x1 - 0.3, 0.32, 1.46], [x0 + 0.3, 0.32, 1.46], UNDER, [0, -1, 0]);
    for (const [x, o] of [[x0, -1], [x1, 1]] as const) b.quad([x, 0.8, -1.6], [x, 0.8, 1.6], [x - o * 0.3, 0.32, 1.46], [x - o * 0.3, 0.32, -1.46], UNDER, [o, 0, 0]);
    for (const e of ends) {
        endWall(b, e * (L - JOINT), e, SECTION, DARK);
        bellows(b, e * (L - JOINT), e * L, 1.56, 0.85, 3.6);
    }
    bogie(b, pivots[0], false); bogie(b, pivots[1], true);
}

/** Over each doorway a hood with the display. */
function hoods(b: CarBuilder, doors: Door[]) {
    for (const d of doors) for (const s of [1, -1]) {
        b.into = 'both';
        b.box(d.x - 0.82, d.x + 0.82, 3.27, 3.62, Math.min(s * 1.2, s * 1.6), Math.max(s * 1.2, s * 1.6), roof, s > 0 ? 'bL' : 'bR');
        b.into = 'near';
        const face = (w: number, y0: number, y1: number, z: number): [V3, V3, V3, V3] => [[d.x - s * w, y0, s * z], [d.x + s * w, y0, s * z], [d.x + s * w, y1, s * z], [d.x - s * w, y1, s * z]];
        b.quad(...face(0.72, 3.33, 3.56, 1.606), DARK, [0, 0, s]);
        b.sheet(face(0.66, 3.365, 3.525, 1.612), [ROW.sign[0], 0, ROW.sign[1], 1], surface('#000000', SIGN), [0, 0, s]);
    }
}

/** The wings by themselves, large, under the windows. */
function wings(b: CarBuilder, x: number) {
    const uv = uvOf('sj'), w = 0.62;
    b.into = 'near';
    for (const s of [1, -1]) onSide(b, SECTION, s, x - w, x + w, 1.3, 1.78, 0.012, { ...paint, kind: MARK }, [uv[0], uv[1], uv[2], uv[1] + (uv[3] - uv[1]) * 0.53]);
}

/** Steel, the band of dark glass from x0 to x1, black rubber on either side of the doors. */
const coat = (doors: Door[], x0: number, x1: number) => (x: number, y: number): Surface =>
    doors.some((d) => Math.abs(x - d.x) < d.w / 2 + 0.08) && y < 3.2 ? edge : y > 3.4 ? roof : y > LO && y < HI && x > x0 && x < x1 ? band : paint;
const sides = (doors: Door[]) => doors.flatMap((d) => [d.x - d.w / 2 - 0.08, d.x + d.w / 2 + 0.08]);

function nose(b: CarBuilder) {
    const under = { ...front.section[0]! };
    b.into = 'near';
    front.skin(b, 1, [0.8, 1.15, 1.25, 1.6, 1.95, 2.1, 2.5, 2.95, 3.3, 3.52, 3.62, 3.72, 3.83, 3.88, 3.92, 3.95], PLAN, paint);
    low.skin(b, 1, [0.2, 0.5, 0.8], PLAN, plough);
    b.into = 'far';
    front.skin(b, 1, [0.8, 1.25, 2.1, 3.3, 3.62, 3.83, 3.95], FAR_PLAN, paint);
    low.skin(b, 1, [0.2, 0.8], FAR_PLAN, plough);
    b.into = 'both';
    b.quad([at(1), 0.8, -1.4], [at(1), 0.8, 1.4], [at(CAB), 0.8, under[0]], [at(CAB), 0.8, -under[0]], UNDER, [0, -1, 0]);
    // the coupler under its cover
    b.box(at(0.4), at(-0.2), 0.7, 1.12, -0.43, 0.43, black, 'r');
    b.box(at(-0.2), at(-COUPLER), 0.75, 1.07, -0.4, 0.4, black, 'r');

    b.into = 'near';
    // SJ's mark and the number under the windscreen, the flap, two wipers
    const h = 0.34, w = h * aspect('sj') / 2;
    front.wrap(b, 1, w, -w, 1.52, 1.52 + h, uvOf('sj'), { ...paint, kind: MARK }, 4);
    front.wrap(b, 1, -0.42, -0.94, 1.87, 2.065, [ROW.number[0], 0, ROW.number[1], 1], { ...paint, kind: NUMBER }, 4);
    const f = (y: number, z: number, up: number) => front.on(1, y, z, up);
    b.quad(f(1.42, 0.3, 0.05), f(1.42, -0.3, 0.05), f(1.27, -0.2, 0.09), f(1.27, 0.2, 0.09), hatch, [1, 0.2, 0]);
    for (const [z, y] of [[0.52, 2.62], [0.6, 2.95]] as const) b.beam(f(2.12, 0.06, 0.05), f(y, z, 0.05), 0.016, DARK);

    // the side window, in its frame, with a camera behind it; SJ's mark under it
    for (const s of [1, -1]) {
        const z = (x: number, y: number) => {
            // (the side is still coming out to its full width there)
            const d = Math.max(0, NOSE - x - back(y));
            let g = 1;
            for (let i = 0; i + 1 < PLAN.length; i++) if (d <= PLAN[i + 1]![1]) { const [a, p] = PLAN[i]!, [c, q] = PLAN[i + 1]!; g = a + (c - a) * (d - p) / (q - p); break; }
            return s * (widthAt(SECTION, y) * g + 0.02);
        };
        const x0 = at(3.55), x1 = at(2.85), p = { u: (x0 + x1) / 2, v: 2.52, hw: (x1 - x0) / 2, hh: 0.52, cab: true };
        const ys = [2.0, 2.5, 2.95, 3.04], xs = [x0, p.u, x1];
        for (let i = 0; i + 1 < ys.length; i++) for (let j = 0; j + 1 < xs.length; j++) {
            const [a, c] = [xs[j]!, xs[j + 1]!], [u, v] = [ys[i]!, ys[i + 1]!];
            b.glass([[a, u, z(a, u)], [c, u, z(c, u)], [c, v, z(c, v)], [a, v, z(a, v)]], (q) => [q[0], q[1]], p, paint, [0, 0.1, s]);
        }
        b.box(at(3.78), at(3.58), 3.1, 3.2, Math.min(s * 1.56, s * 1.7), Math.max(s * 1.56, s * 1.7), hatch);
        onSide(b, SECTION, s, p.u - 0.2, p.u + 0.2, 1.62, 1.86, 0.012, { ...paint, kind: MARK }, uvOf('sj'));
    }
}
function back(y: number): number {
    for (let i = 0; i + 1 < BACK.length; i++) if (y <= BACK[i + 1]![0]) { const [a, p] = BACK[i]!, [c, q] = BACK[i + 1]!; return p + (q - p) * Math.max(0, (y - a) / (c - a)); }
    return BACK.at(-1)![1];
}

/** An end car; `up`: its pantograph is raised. */
function end(up: boolean): CarModel {
    const b = new CarBuilder(), L = END / 2, rear = -L + JOINT, pivots: [number, number] = [-L + 3.8 + 2 * PIVOT, -L + 3.8];
    b.nose = NOSE;
    const doors = [door(at(11.1))], wins = [...[5.1, 7.2, 9.25].map((d) => win(at(d), 1.8)), ...Array.from({ length: 6 }, (_, i) => win(at(13.0 + i * 2.1))), win(at(25.4), 1.5)];
    const band0 = rear + 0.14, band1 = at(CAB + 0.14);
    hull(b, { x0: rear, x1: at(CAB), section: SECTION, doors, wins, cuts: [band0, band1, ...sides(doors)], rows: [3.4], paint: coat(doors, band0, band1), far: { door: shut, rows: [LO, HI, 3.3, 3.4, 3.62, 3.83] } });
    nose(b);
    b.into = 'both';
    for (const d of doors) doorway(b, d, SECTION, leaf);
    hoods(b, doors);
    wings(b, at(17.2));
    below(b, L, pivots, [-1], [at(5.4), rear + 1.5]);
    // the roof: the pantograph by the joint, the line from it along the middle
    const x = rear + 3.4;
    if (up) pantograph(b, x, 3.94, 1, '#5c3a36'); else folded(b, x, 3.94, 1, surface('#5c3a36'));
    b.into = 'near';
    for (let k = 0; k < 4; k++) b.box(x + 2 + k * 0.9 - 0.07, x + 2 + k * 0.9 + 0.07, 3.9, 4.14, -0.07, 0.07, surface('#7a4b3a'), 'b');
    b.beam([x + 0.9, 4.16, 0], [x + 4.9, 4.16, 0], 0.025, DARK);
    b.into = 'both';
    b.box(at(9.6), at(6.6), 3.86, 4.06, -0.7, 0.7, roof, 'b');
    return { geo: b.geometry(), len: END, front: pivots[0], rear: pivots[1], cab: true, doors, width: 1.725, box: { x0: -L, x1: L, y0: 0.2, y1: 3.95 } };
}

function mid(): CarModel {
    const b = new CarBuilder(), L = MID / 2, e = L - JOINT;
    const doors = [door(4.9)], wins = [...[11.75, 9.65, 7.55].map((x) => win(x)), ...Array.from({ length: 7 }, (_, i) => win(2.95 - i * 2.1)), win(-11.75)];
    const reach = e - 0.14;
    hull(b, { x0: -e, x1: e, section: SECTION, doors, wins, cuts: [-reach, reach, ...sides(doors)], rows: [3.4], paint: coat(doors, -reach, reach), far: { door: shut, rows: [LO, HI, 3.3, 3.4, 3.62, 3.83] } });
    b.into = 'both';
    for (const d of doors) doorway(b, d, SECTION, leaf);
    hoods(b, doors);
    wings(b, -4.6);
    below(b, L, [PIVOT, -PIVOT], [-1, 1], [10.6, -10.6]);
    b.into = 'both';
    b.box(-1.8, 1.6, 3.86, 4.06, -0.7, 0.7, roof, 'b');
    return { geo: b.geometry(), len: MID, front: PIVOT, rear: -PIVOT, cab: false, doors, width: 1.725, box: { x0: -L, x1: L, y0: 0.2, y1: 3.95 } };
}

export const x55 = { panto: () => end(true), end: () => end(false), mid };
