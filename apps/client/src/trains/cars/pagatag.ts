// Pågatåg: Skånetrafiken's X61 (Alstom Coradia Nordic), four cars on five bogies, 74.3 m over the
// couplers. What it is made from and what is guessed: refs.md.
import { CarBuilder, MARK, NUMBER, PAGATAG, SIGN, surface, type Surface, type V3 } from './build.ts';
import { aspect, uvOf, ROW, type Mark } from './atlas.ts';
import { DARK, LABEL, LID, RELEASE, UNDER, bellows, bogie, fittings, doorway, endWall, hull, onSide, pantograph, widthAt, type Door, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const BLUE = '#7276de';
const paint = surface(BLUE, undefined, PAGATAG), plain = surface(BLUE), roof = surface('#5b5f68'), box = surface('#3b3e44'), grille = surface('#8d9196'), skirt = surface('#6266c8', undefined, PAGATAG);
const coupler = surface('#202226');
/** The way through from car to car, behind the bellows. */
const WAY = { z: 0.62, lo: 0.78, hi: 2.95 };

export const SECTION: [number, number][] = [[1.46, 0.36], [1.57, 0.62], [1.63, 1.25], [1.63, 2.7], [1.6, 3.41], [1.54, 3.74], [1.2, 3.86], [0, 3.9]];
const SILL = 0.78, HEAD_Y = 2.98, LO = 1.54, HI = 2.51;
const win = (x: number, w = 1.14): Win => ({ x, w, lo: LO, hi: HI });
const door = (x: number): Door => ({ x, w: 1.36, sill: SILL, head: HEAD_Y });
export const LEAF_WINDOW = { lo: 1.4, hi: 2.62, w: 0.36 };
const leaf = { paint, ...LEAF_WINDOW };

export const END = 20.75, MID = 16.4;
const JOINT = 0.24;
/** The nose is this far behind the coupler's face. */
const COUPLER = 0.5;
/** The end car's front (x), and where the cars' insides end at a joint. */
export const NOSE = END / 2 - COUPLER, REAR_END = -END / 2 + JOINT, REAR_MID = -MID / 2 + JOINT;
/** Each car's doorways and windows, the same on both sides. */
export const END_DOORS = [door(NOSE - 15.4)], END_WINS = [5.16, 6.97, 8.7, 10.35, 12.0, 13.6, 17.15, 19.05].map((d) => win(NOSE - d));
export const MID_DOORS = [door(3.7)], MID_WINS = [7.0, 5.55, 1.85, 0.2, -1.45, -3.1, -4.75, -6.4].map((x) => win(x));
export const LOW_DOORS = [door(-3.9), door(3.9)], LOW_WINS = [-6.9, -5.73, -1.9, 0, 1.9, 5.75, 6.95].map((x) => win(x, Math.abs(x) > 5 ? 0.94 : 1.14));

/** How far back the nose's middle is at height y. */
function back(y: number): number {
    const p: [number, number][] = [[0.36, 0.3], [0.62, 0.06], [0.98, 0], [1.46, 0.07], [2.02, 0.34], [2.67, 0.77], [3.39, 1.29], [3.74, 1.6], [3.86, 1.95], [4.02, 2.4], [4.1, 3.0]];
    for (let i = 0; i + 1 < p.length; i++) if (y <= p[i + 1]![0]) { const [a, da] = p[i]!, [b, db] = p[i + 1]!; return da + (db - da) * Math.max(0, (y - a) / (b - a)); }
    return p.at(-1)![1];
}
/** The nose's surface: round the corner from the middle (t = 0) to the side (t = 1), at height y. */
function noseAt(nose: number, y: number, t: number, side: number, deep = 1.25): V3 {
    const a = t * Math.PI / 2, w = capWidth(y), d = back(y), end = 3.55;
    const sin = Math.sin(a) ** 0.7, cos = Math.cos(a) ** 0.7;
    return [nose - d - Math.min(deep, end - d) * (1 - cos), y, side * w * sin];
}
/** The cab's roof is higher than the cars'. */
const CAP: [number, number][] = [[1.4, 0.36], [1.55, 0.62], [1.63, 1.25], [1.63, 2.7], [1.6, 3.41], [1.5, 3.74], [1.28, 3.95], [0.8, 4.07], [0, 4.1]];
const capWidth = (y: number) => widthAt(CAP, y);
/** The place on the nose's surface at (z, y), a little proud of it. */
function onNose(nose: number, y: number, z: number): V3 {
    const t = Math.asin(Math.min(1, (Math.abs(z) / capWidth(y)) ** (1 / 0.7))) / (Math.PI / 2);
    const p = noseAt(nose, y, t, Math.sign(z) || 1);
    return [p[0] + 0.012, y, z];
}

function mark(b: CarBuilder, m: Mark, x: number, y: number, h: number, sides: (1 | -1)[] = [1, -1], s: Surface = paint) {
    const w = h * aspect(m);
    for (const side of sides) {
        onSide(b, SECTION, side, x - w / 2, x + w / 2, y, y + h, 0.012, { ...s, kind: MARK }, uvOf(m));
    }
}
/** A display over a window, with where the train goes. */
function sign(b: CarBuilder, x: number, y: number, w: number, h: number) {
    for (const side of [1, -1]) {
        onSide(b, SECTION, side, x - w / 2 - 0.05, x + w / 2 + 0.05, y - 0.04, y + h + 0.04, 0.01, DARK);
        onSide(b, SECTION, side, x - w / 2, x + w / 2, y, y + h, 0.016, surface('#000000', SIGN), [ROW.sign[0], 0, ROW.sign[1], 1]);
    }
}

function roofBoxes(b: CarBuilder, boxes: [number, number, number][]) {
    b.into = 'both';
    for (const [x0, x1, h] of boxes) {
        b.box(x0, x1, 3.8, 3.8 + h, -1.12, 1.12, box, 'b');
        b.into = 'near';
        const n = Math.max(1, Math.floor((x1 - x0) / 1.1));
        for (let i = 0; i < n; i++) { const c = x0 + (i + 0.5) * (x1 - x0) / n; b.quad([c - 0.4, 3.805 + h, -0.8], [c + 0.4, 3.805 + h, -0.8], [c + 0.4, 3.805 + h, 0.8], [c - 0.4, 3.805 + h, 0.8], grille, [0, 1, 0]); }
        b.into = 'both';
    }
}

/** The paint by height: the skirt a shade darker, the roof grey. */
const coat = (_x: number, y: number) => y > 3.82 ? roof : y < 0.62 ? skirt : paint;
const shut = (_x: number, y: number) => y > 1.4 && y < 2.62 ? surface('#4a4d92') : plain;

function end(): CarModel {
    const b = new CarBuilder(), L = END / 2, nose = L - COUPLER, cab = nose - 3.55, rear = -L + JOINT;
    b.nose = nose;
    const at = (d: number) => nose - d;
    const doors = END_DOORS, wins = END_WINS;
    // the driver's door, and the wheel well's edge, are lines in the paint
    hull(b, { x0: rear, x1: cab, section: SECTION, doors, wins, wells: [{ x0: rear, x1: rear + 1.75, y: 0.84 }, { x0: at(6.75), x1: cab, y: 0.84 }], paint: coat, far: { door: shut, rows: [1.25, 2.7, 3.41, 3.74, 3.86] } });
    endWall(b, rear, -1, SECTION, DARK, WAY);
    bellows(b, rear, -L, 1.38, 0.62, 3.62);
    doorway(b, doors[0]!, SECTION, leaf);

    // the nose: rows up, round the corner from its middle to the side, and back to the cab's end
    const skin = (ys: number[], ts: number[]) => {
        for (let i = 0; i + 1 < ys.length; i++) for (const side of [1, -1]) {
            const row = (y: number): V3[] => [...ts.map((t) => noseAt(nose, y, t, side)), [cab, y, side * capWidth(y)]];
            const p = row(ys[i]!), q = row(ys[i + 1]!), s = (ys[i]! + ys[i + 1]!) / 2 < 0.62 ? skirt : paint;
            for (let j = 0; j + 1 < p.length; j++) b.quad(p[j]!, p[j + 1]!, q[j + 1]!, q[j]!, s, [1, ys[i]! > 3.7 ? 2 : 0.3, side * (j + 1 === p.length - 1 ? 9 : 0.4)]);
        }
        // its back, where it stands higher than the cars' roof
        for (let i = 0; i + 1 < CAP.length; i++) { const [za, ya] = CAP[i]!, [zb, yb] = CAP[i + 1]!; if (yb > 3.4) b.quad([cab, ya, -za], [cab, ya, za], [cab, yb, zb], [cab, yb, -zb], paint, [-1, 0, 0]); }
    };
    b.into = 'near';
    skin([0.36, 0.62, 0.98, 1.25, 1.46, 1.74, 2.02, 2.35, 2.67, 3.03, 3.41, 3.74, 3.86, 3.95, 4.02, 4.07, 4.1], [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.85, 1]);
    b.into = 'far';
    skin([0.36, 0.98, 1.74, 2.67, 3.41, 3.86, 4.1], [0, 0.3, 0.65, 1]);

    // the cab's side window (cut aslant in front) and the driver's door
    b.into = 'near';
    const glassy = surface(BLUE, undefined, PAGATAG), UP = 0.012;
    for (const side of [1, -1]) {
        const z = (y: number) => side * (capWidth(y) + UP);
        const x0 = at(2.44), x1 = at(1.98), pane = { u: (x0 + x1) / 2, v: 2.45, hw: (x1 - x0) / 2, hh: 0.47, cab: true };
        b.glass([[x0, 1.98, z(1.98)], [x1, 1.98, z(1.98)], [x1, 2.92, z(2.92)], [x0, 2.92, z(2.92)]], (p) => [p[0], p[1]], pane, glassy, [0, 0, side]);
        const d0 = at(3.52), d1 = at(2.7), w = { u: (d0 + d1) / 2, v: 2.45, hw: 0.21, hh: 0.46, cab: true };
        const line = (a: number, y0: number, c: number, y1: number) => onSide(b, CAP, side, a, c, y0, y1, UP, DARK);
        line(d0 - 0.015, 0.8, d0 + 0.015, 3.12); line(d1 - 0.03, 0.8, d1 + 0.03, 3.12); line(d0, 3.1, d1, 3.125); line(d0, 0.79, d1, 0.81);
        const zo = (y: number) => z(y) + side * 0.002;
        b.glass([[w.u - 0.21, 1.99, zo(1.99)], [w.u + 0.21, 1.99, zo(1.99)], [w.u + 0.21, 2.91, zo(2.91)], [w.u - 0.21, 2.91, zo(2.91)]], (p) => [p[0], p[1]], w, glassy, [0, 0, side]);
        // the county's mark behind the headlamp
        const h = 0.3, mw = h * aspect('skane'), mx = at(2.08), l = mx - side * mw / 2, r = mx + side * mw / 2;
        b.sheet([[l, 1.58, z(1.58)], [r, 1.58, z(1.58)], [r, 1.58 + h, z(1.58 + h)], [l, 1.58 + h, z(1.58 + h)]], uvOf('skane'), { ...paint, kind: MARK }, [0, 0, side]);
    }
    // the name under the windscreen, the number at both sides of the coupler, the display in the glass
    const wrap = (z0: number, z1: number, y0: number, y1: number, uv: [number, number, number, number], s: Surface, n: number) => {
        for (let i = 0; i < n; i++) {
            // (seen from in front, the train's right side is on the left)
            const f = i / n, g = (i + 1) / n, za = z0 + (z1 - z0) * f, zb = z0 + (z1 - z0) * g, ua = uv[0] + (uv[2] - uv[0]) * f, ub = uv[0] + (uv[2] - uv[0]) * g;
            b.sheet([onNose(nose, y0, za), onNose(nose, y0, zb), onNose(nose, y1, zb), onNose(nose, y1, za)], [ua, uv[1], ub, uv[3]], s, [1, 0, 0]);
        }
    };
    wrap(0.47, -0.47, 1.27, 1.47, uvOf('skanetrafikenFront'), { ...paint, kind: MARK }, 6);
    const number: [number, number, number, number] = [ROW.number[0], 0, ROW.number[1], 1];
    wrap(1.16, 0.72, 1.04, 1.22, number, { ...paint, kind: NUMBER }, 2);
    wrap(-0.72, -1.16, 1.04, 1.22, number, { ...paint, kind: NUMBER }, 2);
    wrap(0.62, -0.62, 3.2, 3.36, [ROW.sign[0], 0, ROW.sign[1], 1], surface('#000000', SIGN), 4);
    // wiper
    b.beam(onNose(nose, 2.16, -0.12), onNose(nose, 2.95, 0.22), 0.018, DARK);
    // the coupler and the plough under it
    b.into = 'both';
    b.box(nose - 0.3, L, 0.82, 1.16, -0.46, 0.46, coupler);
    b.quad([nose - 0.95, 0.16, -0.95], [nose - 0.95, 0.16, 0.95], [nose - 0.8, 0.42, 1.05], [nose - 0.8, 0.42, -1.05], UNDER, [1, 0, 0]);

    b.into = 'near';
    mark(b, 'pagatagen', at(10.3), 0.86, 0.5);
    mark(b, 'skanetrafiken', at(9.65), 1.33, 0.17);
    sign(b, at(17.15), 2.62, 1.0, 0.17);
    roofBoxes(b, [[at(6.6), at(4.5), 0.34], [at(11.4), at(7.2), 0.46], [at(18.6), at(13.2), 0.3]]);
    fittings(b, SECTION, paint, [[LID, at(13.6), 0.86], [LID, at(18.9), 0.96], [LABEL, at(17.4), 0.9], [RELEASE, at(15.4) + 0.8, 1.72], [LABEL, at(15.4) + 0.8, 1.52]], { at: [at(7.83), at(12.8), at(18.1)], y0: 0.62, y1: 3.41 });
    bogie(b, at(4.75), false);
    b.into = 'both';
    b.box(rear + 1.75, at(6.75), 0.3, 0.4, -1.3, 1.3, UNDER, 't');
    return { geo: b.geometry(), len: END, front: at(4.75), rear: -L, cab: true, doors, width: SECTION[2]![0], box: { x0: -L, x1: L, y0: 0.2, y1: 4.1 } };
}

function middle(two: boolean): CarModel {
    const b = new CarBuilder(), L = MID / 2, e = L - JOINT;
    b.nose = two ? -2 : -1;
    const doors = two ? LOW_DOORS : MID_DOORS, wins = two ? LOW_WINS : MID_WINS;
    hull(b, { x0: -e, x1: e, section: SECTION, doors, wins, wells: [{ x0: -e, x1: -e + 1.75, y: 0.84 }, { x0: e - 1.75, x1: e, y: 0.84 }], paint: coat, far: { door: shut, rows: [1.25, 2.7, 3.41, 3.74, 3.86] } });
    for (const d of [-1, 1] as const) { endWall(b, d * e, d, SECTION, DARK, WAY); bellows(b, d * e, d * L, 1.38, 0.62, 3.62); }
    // one door is the way in with a wheelchair or a bicycle: orange beside its glass
    for (const d of doors) doorway(b, d, SECTION, two ? leaf : { ...leaf, rim: surface('#ee7a2c') });
    b.into = 'near';
    sign(b, two ? 5.75 : 5.55, 2.62, 1.0, 0.17);
    roofBoxes(b, two ? [[-7.2, -3.2, 0.36], [0.5, 6.8, 0.42]] : [[-7.4, -4.6, 0.4], [4.4, 7.2, 0.36]]);
    fittings(b, SECTION, paint, [...doors.flatMap((d): [number, number, number][] => [[RELEASE, d.x + 0.8, 1.72], [LABEL, d.x + 0.8, 1.52]]), ...(two ? [[LID, -1.4, 0.9], [LID, 1.9, 0.9]] : [[LID, 1.0, 0.9], [LID, -4.6, 0.96]]) as [number, number, number][]], { at: two ? [-0.95, 0.95] : [-3.92, -0.62, 6.28], y0: 0.62, y1: 3.41 });
    if (!two) pantograph(b, -0.4, 3.9, -1);
    // (a bogie stands under each joint: the first middle car has both its own)
    if (!two) { bogie(b, L, false); bogie(b, -L, true); } else bogie(b, -L, true);
    b.into = 'both';
    b.box(-L + 2, L - 2, 0.3, 0.4, -1.3, 1.3, UNDER, 't');
    return { geo: b.geometry(), len: MID, front: L, rear: -L, cab: false, doors, width: SECTION[2]![0], box: { x0: -L, x1: L, y0: 0.2, y1: 4.1 } };
}

export const pagatag = { end, mid: () => middle(false), low: () => middle(true) };
