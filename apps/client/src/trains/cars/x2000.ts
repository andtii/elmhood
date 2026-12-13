// SJ's X2000: a power car, coaches and a driving trailer, dark grey with bands of bright ribs and green
// seat signs on the doors. What it is made from and what is guessed: refs.md. The ribs, the
// windscreens and the lamps are the shader's: `x2000` in material.ts.
import { CarBuilder, MARK, NUMBER, PAINT, SIGN, X2000, surface, type V3 } from './build.ts';
import { ROW, aspect, uvOf, type Mark } from './atlas.ts';
import { DARK, UNDER, bellows, bogie, doorway, endWall, hull, onSide, pantograph, widthAt, type Door, type LeafLook, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const GREY = '#4b5157';
const paint = surface(GREY, PAINT, X2000), plain = surface(GREY), roof = surface('#7c8286'), hump = surface('#92979b'), skirt = surface('#3c3e40'), light = surface('#a19f98'), amber = surface('#e0a81c'), line = surface('#2b2e31');

const SECTION: [number, number][] = [[1.46, 0.75], [1.54, 1.1], [1.54, 1.95], [1.49, 2.75], [1.36, 3.25], [1.05, 3.62], [0.5, 3.79], [0, 3.814]];
const LO = 1.93, HI = 2.68, JOINT = 0.12;
const POWER = 17.447, COACH = 24.95, TRAILER = 21.98;
const win = (x: number, w = 1.46): Win => ({ x, w, lo: LO, hi: HI });
/** A door by the car's end: it slides in over the side, towards the middle of the car. */
const door = (x: number): Door => ({ x, w: 0.86, sill: 1.0, head: 3.08, slides: x > 0 ? -1 : 1 });

/** On a leaf: the green sign with the seats, and where the train goes, in the window. */
const leaf: LeafLook = {
    paint: plain, lo: 2.0, hi: 2.62, w: 0.46,
    stripe: (b, x0, z, side, dir) => {
        const w = 0.5, a = dir < 0 ? x0 : x0 + 0.86 - w, c = a + w, y0 = 1.28, y1 = 1.74, up = side * 0.002;
        const l = side > 0 ? a : c, r = side > 0 ? c : a, uv = uvOf('seats');
        // (its round end is towards the opening, whichever side of the car it is on)
        const turn = (side > 0) === (dir < 0);
        b.sheet([[l, y0, z(y0) + up], [r, y0, z(y0) + up], [r, y1, z(y1) + up], [l, y1, z(y1) + up]], turn ? uv : [uv[2], uv[1], uv[0], uv[3]], { ...plain, kind: MARK }, [0, 0, side]);
        const m = x0 + 0.43, h = 0.19, s0 = side > 0 ? m - h : m + h, s1 = side > 0 ? m + h : m - h;
        b.quad([m - 0.2, 2.06, z(2.06) + up], [m + 0.2, 2.06, z(2.06) + up], [m + 0.2, 2.2, z(2.2) + up], [m - 0.2, 2.2, z(2.2) + up], DARK, [0, 0, side]);
        b.sheet([[s0, 2.1, z(2.1) + 2 * up], [s1, 2.1, z(2.1) + 2 * up], [s1, 2.16, z(2.16) + 2 * up], [s0, 2.16, z(2.16) + 2 * up]], [ROW.sign[0], 0, ROW.sign[1], 1], surface('#000000', SIGN), [0, 0, side]);
    },
};

const coat = (wins: Win[]) => (x: number, y: number) => y > 3.4 ? roof : y > LO && y < HI && wins.some((w) => Math.abs(x - w.x) < w.w / 2) ? plain : paint;
const shut = (_x: number, y: number) => y > leaf.lo && y < leaf.hi ? surface('#26282b') : plain;

/** A mark on both sides, its middle at x. */
function mark(b: CarBuilder, m: Mark, x: number, y: number, h: number) {
    const w = h * aspect(m);
    for (const side of [1, -1]) onSide(b, SECTION, side, x - w / 2, x + w / 2, y, y + h, 0.012, { ...paint, kind: MARK }, uvOf(m));
}

/** What every car has: the smooth skirt between its bogies, lamps over its doors, bogies, the joints. */
function below(b: CarBuilder, L: number, pivot: number, doors: Door[], front: boolean) {
    b.into = 'both';
    const x0 = -pivot + 2.1, x1 = pivot - 2.1;
    for (const s of [1, -1]) {
        b.quad([x0, 0.75, s * 1.46], [x1, 0.75, s * 1.46], [x1 - 0.2, 0.32, s * 1.34], [x0 + 0.2, 0.32, s * 1.34], skirt, [0, -0.2, s]);
        b.into = 'near';
        for (let x = x0 + 1; x < x1 - 0.6; x += 1.9) b.quad([x, 0.74, s * 1.467], [x + 0.09, 0.74, s * 1.467], [x + 0.17, 0.36, s * 1.36], [x + 0.08, 0.36, s * 1.36], light, [0, -0.2, s]);
        for (const d of doors) b.box(d.x - 0.05, d.x + 0.05, 3.3, 3.42, Math.min(s * 1.28, s * 1.37), Math.max(s * 1.28, s * 1.37), amber);
        b.into = 'both';
    }
    b.quad([x0 + 0.2, 0.32, -1.34], [x1 - 0.2, 0.32, -1.34], [x1 - 0.2, 0.32, 1.34], [x0 + 0.2, 0.32, 1.34], UNDER, [0, -1, 0]);
    for (const [x, o] of [[x0, -1], [x1, 1]] as const) b.quad([x, 0.75, -1.46], [x, 0.75, 1.46], [x - o * 0.2, 0.32, 1.34], [x - o * 0.2, 0.32, -1.34], UNDER, [o, 0, 0]);
    for (const e of front ? [-1] : [-1, 1]) {
        endWall(b, e * (L - JOINT), e as 1 | -1, SECTION, DARK);
        bellows(b, e * (L - JOINT), e * L, 1.4, 0.85, 3.45);
    }
    bogie(b, pivot, false); bogie(b, -pivot, true);
}

/** Under the lamps the nose has a crease, and the lid over the coupler begins; another goes round the lid's lower edge. */
const LID = 1.5, CHIN = 1.28;
/** How far back the nose's middle is at height y. */
const BACK: [number, number][] = [[0.2, 1.15], [0.55, 1.0], [0.8, 0.62], [1.0, 0.32], [1.28, 0], [LID, 0.07], [1.95, 0.47], [2.3, 0.82], [2.64, 1.2], [3.2, 1.85], [3.45, 2.2], [3.65, 2.7], [3.77, 3.3], [3.814, 3.9]];
function back(y: number): number {
    for (let i = 0; i + 1 < BACK.length; i++) if (y <= BACK[i + 1]![0]) { const [a, p] = BACK[i]!, [b, q] = BACK[i + 1]!; return p + (q - p) * Math.max(0, (y - a) / (b - a)); }
    return BACK.at(-1)![1];
}
/** The nose from above: how far out (of half the width) and how far back. */
const PLAN: [number, number][] = [[0, 0], [0.4, 0.03], [0.66, 0.12], [0.82, 0.3], [0.92, 0.62], [0.975, 1.05], [1, 1.6]];
const NOSE_LEN = 4.2;
const half = (y: number) => y >= 0.75 ? widthAt(SECTION, y) : 1.2 + (1.46 - 1.2) * (y - 0.2) / 0.55;
/** Where it is at (y, z), a little proud of it. */
function onNose(nose: number, y: number, z: number): V3 {
    const f = Math.min(1, Math.abs(z) / half(y));
    for (let i = 0; i + 1 < PLAN.length; i++) if (f <= PLAN[i + 1]![0]) { const [a, p] = PLAN[i]!, [b, q] = PLAN[i + 1]!; return [nose - back(y) - p - (q - p) * (f - a) / (b - a) + 0.02, y, z]; }
    return [nose - back(y) - 1.6, y, z];
}

function cab(b: CarBuilder, nose: number) {
    const end = nose - NOSE_LEN, at = (d: number) => nose - d;
    const skin = (ys: number[], plan: [number, number][]) => {
        for (let i = 0; i + 1 < ys.length; i++) for (const side of [1, -1]) {
            const row = (y: number): V3[] => [...plan.map(([f, d]): V3 => [Math.max(nose - back(y) - d, end), y, side * half(y) * f]), [end, Math.max(y, 0.75), side * half(Math.max(y, 0.75))]];
            const p = row(ys[i]!), q = row(ys[i + 1]!), m = (ys[i]! + ys[i + 1]!) / 2;
            for (let j = 0; j + 1 < p.length; j++) {
                // (the plough and the skirt under the chin end before the bogie)
                if (m < 0.75 && j === p.length - 2) continue;
                b.quad(p[j]!, p[j + 1]!, q[j + 1]!, q[j]!, m < 0.75 ? light : paint, [1, ys[i]! > 3.4 ? 2 : ys[i]! < 1.2 ? -0.3 : 0.5, side * (j >= p.length - 3 ? 4 : 0.5)]);
            }
        }
    };
    const parts = (rows: number[][], plan: [number, number][]) => rows.forEach((ys, i) => b.crease(i + 1, () => skin(ys, plan)));
    b.into = 'near'; parts([[0.2, 0.55, 0.75, 0.88, 1.0, CHIN], [CHIN, LID], [LID, 1.72, 1.95, 2.3, 2.64, 2.92, 3.2, 3.45, 3.65, 3.77, 3.814]], PLAN);
    b.into = 'far'; parts([[0.2, 0.75, CHIN], [CHIN, LID], [LID, 1.95, 2.64, 3.2, 3.65, 3.814]], [PLAN[0]!, PLAN[2]!, PLAN[4]!, PLAN[6]!]);
    b.into = 'both';
    b.quad([at(1.6), 0.75, -1.4], [at(1.6), 0.75, 1.4], [end, 0.75, 1.46], [end, 0.75, -1.46], UNDER, [0, -1, 0]);

    // SJ's mark and the number, under the windscreens
    b.into = 'near';
    const wrap = (z0: number, z1: number, y0: number, y1: number, uv: [number, number, number, number], kind: number, n: number) => {
        for (let i = 0; i < n; i++) {
            const f = i / n, g = (i + 1) / n, za = z0 + (z1 - z0) * f, zb = z0 + (z1 - z0) * g, ua = uv[0] + (uv[2] - uv[0]) * f, ub = uv[0] + (uv[2] - uv[0]) * g;
            b.sheet([onNose(nose, y0, za), onNose(nose, y0, zb), onNose(nose, y1, zb), onNose(nose, y1, za)], [ua, uv[1], ub, uv[3]], { ...paint, kind }, [1, 0.6, 0]);
        }
    };
    const w = 0.3 * aspect('sj') / 2 * 1.1;
    wrap(w, -w, 1.99, 2.29, uvOf('sj'), MARK, 6);
    wrap(-0.66, -1.16, 1.95, 2.13, [ROW.number[0], 0, ROW.number[1], 1], NUMBER, 8);
    for (const z of [-1, 1]) b.beam(onNose(nose, 2.6, z * 0.4), onNose(nose, 3.0, z * 0.85), 0.016, DARK);

    // the side window and the driver's door
    for (const side of [1, -1]) {
        const z = (x: number, y: number) => { let f = 1; const d = nose - back(y) - x; for (let i = 0; i + 1 < PLAN.length; i++) if (d <= PLAN[i + 1]![1]) { const [a, p] = PLAN[i]!, [c, q] = PLAN[i + 1]!; f = a + (c - a) * Math.max(0, (d - p) / (q - p)); break; } return side * (half(y) * f + 0.025); };
        const x0 = at(3.95), x1 = at(3.35), pane = { u: (x0 + x1) / 2, v: 2.6, hw: (x1 - x0) / 2, hh: 0.34, cab: true };
        // (in pieces: the side bulges)
        const ys = [2.26, 2.3, 2.64, 2.92, 2.94], xm = (x0 + x1) / 2;
        for (let i = 0; i + 1 < ys.length; i++) for (const [a, c] of [[x0, xm], [xm, x1]] as const) { const p = ys[i]!, q = ys[i + 1]!; b.glass([[a, p, z(a, p)], [c, p, z(c, p)], [c, q, z(c, q)], [a, q, z(a, q)]], (v) => [v[0], v[1]], pane, plain, [0, 0.1, side]); }
        for (const d of [4.28, 4.92]) onSide(b, SECTION, side, at(d) - 0.012, at(d) + 0.012, 0.95, 3.15, 0.008, line);
        onSide(b, SECTION, side, at(4.92), at(4.28), 3.14, 3.165, 0.008, line);
    }
}

function power(): CarModel {
    const b = new CarBuilder(), L = POWER / 2, nose = L, rear = -L + JOINT, pivot = 4.475;
    b.nose = nose;
    hull(b, { x0: rear, x1: nose - NOSE_LEN, section: SECTION, doors: [], wins: [], paint: coat([]), far: { door: shut, rows: [1.95, 3.25, 3.4] } });
    cab(b, nose);
    below(b, L, pivot, [], true);
    b.into = 'both';
    b.box(-6.6, -1.2, 3.74, 3.98, -0.8, 0.8, roof, 'b');
    b.into = 'near';
    for (let x = -6.3; x < -1.6; x += 0.8) b.quad([x, 3.985, -0.6], [x + 0.55, 3.985, -0.6], [x + 0.55, 3.985, 0.6], [x, 3.985, 0.6], skirt, [0, 1, 0]);
    b.box(-0.9, -0.3, 3.8, 4.15, -0.25, 0.25, surface('#a33a30'), 'b');
    pantograph(b, 1.6, 3.8, -1, '#1f6f56');
    b.cylinder('z', nose - 4.6, 3.86, 0, 0.1, 0.16, 8, DARK);
    return { geo: b.geometry(), len: POWER, front: pivot, rear: -pivot, cab: true, doors: [], width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 3.9 } };
}

function trailer(): CarModel {
    const b = new CarBuilder(), L = TRAILER / 2, nose = L, rear = -L + JOINT, pivot = 7.125;
    b.nose = nose;
    const doors = [door(rear + 0.68)], wins = Array.from({ length: 7 }, (_, i) => win(nose - 6.5 - i * 2.07));
    hull(b, { x0: rear, x1: nose - NOSE_LEN, section: SECTION, doors, wins, paint: coat(wins), far: { door: shut, rows: [1.0, 1.95, 3.25, 3.4] } });
    cab(b, nose);
    for (const d of doors) doorway(b, d, SECTION, leaf, 1);
    below(b, L, pivot, doors, true);
    b.into = 'both';
    b.box(-6, -3, 3.72, 3.96, -0.7, 0.7, hump, 'b');
    return { geo: b.geometry(), len: TRAILER, front: pivot, rear: -pivot, cab: true, doors, width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 3.9 } };
}

function coach(bistro: boolean): CarModel {
    const b = new CarBuilder(), L = COACH / 2, e = L - JOINT, pivot = 8.85;
    b.nose = bistro ? -2 : -1;
    const doors = [door(e - 0.68), door(-e + 0.68)];
    const wins = bistro ? Array.from({ length: 4 }, (_, i) => win(8.28 - i * 2.07)) : Array.from({ length: 9 }, (_, i) => win(8.28 - i * 2.07));
    hull(b, { x0: -e, x1: e, section: SECTION, doors, wins, paint: coat(wins), far: { door: shut, rows: [1.0, 1.95, 3.25, 3.4] } });
    for (const d of doors) doorway(b, d, SECTION, leaf, 1);
    b.into = 'near';
    mark(b, 'sj', 9.7, 2.13, 0.36);
    if (bistro) {
        b.into = 'both';
        for (const side of [1, -1]) onSide(b, SECTION, side, -5.4, -1.6, 1.06, 1.82, 0.01, surface('#17a552'));
        b.into = 'near';
        mark(b, 'bistro', -3.5, 1.98, 0.72);
    }
    below(b, L, pivot, doors, false);
    b.into = 'both';
    b.box(4.6, 7.8, 3.72, 3.98, -0.72, 0.72, hump, 'b');
    if (bistro) b.box(-6.5, -4, 3.72, 3.94, -0.6, 0.6, hump, 'b');
    return { geo: b.geometry(), len: COACH, front: pivot, rear: -pivot, cab: false, doors, width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 3.9 } };
}

export const x2000 = { power, trailer, coach: () => coach(false), bistro: () => coach(true) };
