// SJ's trains with a loco in front, InterCity and the night trains: an Rc6 and black, ribbed coaches
// from the 1980s. What they are made from and what is guessed: refs.md. The ribs, the loco's windows
// and the white round the doors are the shader's: `sjBlack` in material.ts. These trains pass
// Älmhult without stopping, so their doors are painted and never open.
import { CarBuilder, HEAD, MARK, NUMBER, PAINT, RIBS, SIGN, SJBLACK, STRIPES, TAIL, surface, type Surface, type V3 } from './build.ts';
import { ROW, aspect, uvOf, type Mark } from './atlas.ts';
import { DARK, UNDER, bogie, endWall, hull, onSide, pantograph, widthAt, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const BLACK = '#303136';
const paint = surface(BLACK, PAINT, SJBLACK), plain = surface(BLACK), iron = surface('#26282c'), grating = surface('#4a4d52', RIBS), yellow = surface('#e2b32c');
const red = surface('#a82a24'), chrome = surface('#b9bcbe'), dull = surface('#8f9396'), glow = surface('#e8eaea', HEAD), tail = surface('#8a1a16', TAIL), green = surface('#1a9a55');
type Section = [number, number][];
const NUMBER_UV: [number, number, number, number] = [ROW.number[0], 0, ROW.number[1], 1];

/** A mark on one side, its middle at x. */
function mark(b: CarBuilder, section: Section, side: number, m: Mark, x: number, y: number, h: number) {
    const w = h * aspect(m);
    onSide(b, section, side, x - w / 2, x + w / 2, y, y + h, 0.012, { ...paint, kind: MARK }, uvOf(m));
}
/** A pair of buffers on the end at `from`, their faces at `to`. */
function buffers(b: CarBuilder, from: number, to: number, square: boolean) {
    const dir = Math.sign(to - from);
    for (const z of [-0.875, 0.875]) {
        b.into = 'near';
        b.cylinder('x', (from + to) / 2, 1.06, z, 0.12, Math.abs(to - from) / 2, 8, iron);
        if (square) b.box(Math.min(to, to - dir * 0.07), Math.max(to, to - dir * 0.07), 0.89, 1.23, z - 0.27, z + 0.27, iron);
        else b.cylinder('x', to - dir * 0.03, 1.06, z, 0.23, 0.03, 12, iron);
        b.into = 'far';
        b.box(Math.min(from, to), Math.max(from, to), 0.9, 1.22, z - 0.24, z + 0.24, iron);
    }
    b.into = 'both';
}

// ---- the loco -----------------------------------------------------------------------------------
const RC = 15.52, RC_PIVOT = 3.85, FRONT = RC / 2 - 0.62, CAB = 5.1;
/** Between the cabs: the gratings along the roof's edges are wider and higher than the cabs' roofs. */
const ROOM: Section = [[1.5, 0.98], [1.55, 1.6], [1.55, 3.4], [1.5, 3.63], [1.28, 4.04], [0.6, 4.08], [0, 4.1]];
const HEAD_: Section = [[1.5, 0.98], [1.55, 1.6], [1.55, 3.36], [1.49, 3.58], [1.32, 3.73], [0.92, 3.84], [0, 3.9]];
const BACK: [number, number][] = [[0.98, 0.02], [1.6, 0], [2.66, 0], [3.5, 0.15], [3.62, 0.24], [3.73, 0.4], [3.84, 0.75], [3.9, 1.3]];
const PLAN: [number, number][] = [[0, 0], [0.45, 0.025], [0.74, 0.09], [0.89, 0.19], [0.97, 0.34], [1, 0.52]];
function along(list: [number, number][], v: number): number {
    for (let i = 0; i + 1 < list.length; i++) if (v <= list[i + 1]![0]) { const [a, p] = list[i]!, [c, q] = list[i + 1]!; return p + (q - p) * Math.max(0, (v - a) / (c - a)); }
    return list.at(-1)![1];
}
/** The front's surface at (y, z), `up` proud of it, at the end `e`. */
const onFront = (e: number, y: number, z: number, up = 0.012): V3 => [e * (FRONT - along(BACK, y) - along(PLAN, Math.abs(z) / widthAt(HEAD_, y)) + up), y, z];

function cab(b: CarBuilder, e: 1 | -1) {
    const skin = (ys: number[], plan: [number, number][]) => {
        for (let i = 0; i + 1 < ys.length; i++) for (const side of [1, -1]) {
            const row = (y: number): V3[] => {
                const w = widthAt(HEAD_, y);
                return [...plan.map(([f, d]): V3 => [e * Math.max(FRONT - along(BACK, y) - d, CAB), y, side * w * f]), [e * CAB, y, side * w]];
            };
            const p = row(ys[i]!), q = row(ys[i + 1]!);
            for (let j = 0; j + 1 < p.length; j++) b.quad(p[j]!, p[j + 1]!, q[j + 1]!, q[j]!, paint, [e, ys[i]! > 3.6 ? 3 : ys[i]! > 3.4 ? 0.8 : 0.1, side * (j === p.length - 2 ? 9 : 0.3)]);
        }
    };
    b.into = 'near'; skin([0.98, 1.6, 2.2, 2.66, 3.08, 3.36, 3.5, 3.58, 3.66, 3.73, 3.79, 3.84, 3.9], PLAN);
    b.into = 'far'; skin([0.98, 1.6, 2.66, 3.5, 3.73, 3.9], [PLAN[0]!, PLAN[2]!, PLAN[4]!, PLAN[5]!]);
    b.into = 'both';
    b.quad([e * (FRONT - 0.3), 0.98, -1.4], [e * (FRONT - 0.3), 0.98, 1.4], [e * CAB, 0.98, 1.5], [e * CAB, 0.98, -1.5], UNDER, [0, -1, 0]);
    buffers(b, e * (FRONT - 0.05), e * RC / 2, true);
    // the plough: two red blades that meet in front, their edge striped
    for (const s of [1, -1]) {
        const tip = e * (FRONT + 0.12), end = e * (FRONT - 0.42);
        b.quad([tip, 0.34, 0.04 * s], [end, 0.34, 1.36 * s], [end, 0.86, 1.36 * s], [tip, 0.8, 0.04 * s], red, [e, 0, 0.5 * s]);
        b.quad([tip + e * 0.05, 0.18, 0.04 * s], [end + e * 0.05, 0.18, 1.36 * s], [end, 0.34, 1.36 * s], [tip, 0.34, 0.04 * s], surface('#e2b32c', STRIPES), [e, 0, 0.5 * s]);
    }

    b.into = 'near';
    // the ledge under the front, and the gutter over the windscreens
    const ledge = (y0: number, y1: number, up: number, s: Surface) => {
        const zs = [-1.54, -1.5, -1.36, -1.1, -0.7, 0, 0.7, 1.1, 1.36, 1.5, 1.54];
        for (let i = 0; i + 1 < zs.length; i++) {
            const [a, c] = [zs[i]!, zs[i + 1]!], o: V3 = [e, 0, (a + c) * 0.3];
            b.quad(onFront(e, y0, a, up), onFront(e, y0, c, up), onFront(e, y1, c, up), onFront(e, y1, a, up), s, o);
            b.quad(onFront(e, y1, a, up), onFront(e, y1, c, up), onFront(e, y1, c, 0), onFront(e, y1, a, 0), s, [0, 1, 0]);
        }
    };
    ledge(1.58, 1.64, 0.07, iron);
    // lamps: two on the roof's edge with a red one between them, two low on the front
    const lamp = (y: number, z: number, r: number, deep: number) => {
        const x = onFront(e, y, z, 0)[0];
        b.cylinder('x', x - e * deep / 2 + e * 0.06, y, z, r * 1.18, deep / 2, 12, iron, chrome);
        b.cylinder('x', x + e * 0.065, y, z, r, 0.008, 12, e > 0 ? glow : dull);
    };
    for (const z of [-1, 1]) { lamp(3.7, z * 0.27, 0.115, 0.5); lamp(1.97, z * 0.92, 0.125, 0.16); }
    b.cylinder('x', onFront(e, 3.7, 0, 0)[0] + e * 0.03, 3.7, 0, 0.07, 0.05, 10, iron, red);
    // rails, steps over the buffers and at the corners, wipers, the cables between them
    for (const z of [-1, 1]) {
        const p = (y: number, w: number, up: number) => onFront(e, y, z * w, up);
        b.beam(p(2.58, 0.72, 0.06), p(2.58, 1.22, 0.07), 0.016, yellow); b.beam(p(2.58, 1.22, 0.07), p(1.66, 1.22, 0.07), 0.016, yellow);
        b.box(Math.min(e * (FRONT + 0.02), e * (FRONT + 0.4)), Math.max(e * (FRONT + 0.02), e * (FRONT + 0.4)), 1.25, 1.31, z * 0.875 - 0.3, z * 0.875 + 0.3, yellow);
        b.box(Math.min(e * (FRONT - 0.2), e * (FRONT + 0.14)), Math.max(e * (FRONT - 0.2), e * (FRONT + 0.14)), 0.9, 0.95, z * 1.3 - 0.22, z * 1.3 + 0.18, yellow);
        b.beam(p(2.62, 0.5, 0.05), p(3.05, 0.78, 0.04), 0.014, DARK);
        b.beam(p(1.25, 0.3, 0.02), p(0.9, 0.42, 0.28), 0.03, iron); b.beam(p(0.9, 0.42, 0.28), p(1.18, 0.16, 0.05), 0.03, iron);
        // the mirror
        const m = e * (FRONT - 0.62);
        b.box(m - 0.09, m + 0.09, 2.84, 3.28, z > 0 ? 1.6 : -1.71, z > 0 ? 1.71 : -1.6, DARK);
    }
    b.box(Math.min(e * FRONT, e * (FRONT + 0.36)), Math.max(e * FRONT, e * (FRONT + 0.36)), 0.96, 1.14, -0.09, 0.09, iron);
    // SJ's mark and the numbers
    const wrap = (z0: number, z1: number, y0: number, y1: number, uv: [number, number, number, number], kind: number, n: number) => {
        for (let i = 0; i < n; i++) {
            const f = i / n, g = (i + 1) / n, za = z0 + (z1 - z0) * f, zb = z0 + (z1 - z0) * g, ua = uv[0] + (uv[2] - uv[0]) * f, ub = uv[0] + (uv[2] - uv[0]) * g;
            b.sheet([onFront(e, y0, za, 0.02), onFront(e, y0, zb, 0.02), onFront(e, y1, zb, 0.02), onFront(e, y1, za, 0.02)], [ua, uv[1], ub, uv[3]], { ...paint, kind }, [e, 0.1, 0]);
        }
    };
    const w = 0.42 * aspect('sj') / 2;
    wrap(e * w, -e * w, 2.1, 2.52, uvOf('sj'), MARK, 4);
    for (const z of [1.06, -1.06]) wrap(z + e * 0.26, z - e * 0.26, 1.36, 1.56, NUMBER_UV, NUMBER, 5);
}

function rc6(): CarModel {
    const b = new CarBuilder(), L = RC / 2;
    b.nose = FRONT;
    hull(b, { x0: -CAB, x1: CAB, section: ROOM, doors: [], wins: [], paint: (_x, y) => y > 4.03 ? iron : y > 3.63 ? grating : paint, far: { door: () => plain, rows: [3.63, 4.04] } });
    b.into = 'both';
    for (const e of [1, -1] as const) {
        // (the gratings end above the cab's roof)
        endWall(b, e * CAB, e, ROOM.slice(2) as Section, iron);
        cab(b, e);
    }
    const loco = { r: 0.645, frame: [0.52, 0.92] as [number, number] };
    bogie(b, RC_PIVOT, false, loco); bogie(b, -RC_PIVOT, true, loco);
    b.into = 'both';
    b.box(-1.7, 1.7, 0.42, 0.98, -1.28, 1.28, UNDER, 't');

    b.into = 'near';
    for (const s of [1, -1]) {
        // the door to the machines, between its yellow rails, and the ladder under it
        for (const u of [2.2, 3.25]) b.beam([s * u, 1.72, s * 1.6], [s * u, 3.36, s * 1.6], 0.018, yellow);
        for (const u of [2.48, 2.97]) b.beam([s * u, 0.46, s * 1.54], [s * u, 1.56, s * 1.57], 0.02, yellow);
        for (const y of [0.5, 0.78, 1.06, 1.34]) b.box(Math.min(s * 2.48, s * 2.97), Math.max(s * 2.48, s * 2.97), y, y + 0.04, s > 0 ? 1.42 : -1.6, s > 0 ? 1.6 : -1.42, yellow);
        // the driver's door, in the cab behind
        for (const u of [-5.2, -5.96]) b.beam([s * u, 1.72, s * 1.6], [s * u, 3.3, s * 1.6], 0.018, yellow);
        for (const x of [-6.2, 6.2]) mark(b, HEAD_, s, 'sj', x + (s * x < 0 ? s * -0.3 : 0), 2.1, 0.36);
        mark(b, ROOM, s, 'wings', 0, 2.88, 0.56);
        mark(b, ROOM, s, 'asea', s * 3.9, 1.3, 0.16);
        mark(b, ROOM, s, 'rcId', s * 1.35, 1.3, 0.14);
        onSide(b, ROOM, s, s * 0.45 - 0.27, s * 0.45 + 0.27, 1.27, 1.47, 0.012, { ...paint, kind: NUMBER }, NUMBER_UV);
    }
    // the roof: insulators and the line between the pantographs, the one in front down, the one behind up
    pantograph(b, -3.9, 4.08, 1, '#a82a24');
    b.beam([-3, 4.46, 0.35], [3.2, 4.46, 0.35], 0.025, red);
    for (const x of [-2.2, -0.2, 1.8]) b.box(x - 0.07, x + 0.07, 4.08, 4.44, 0.28, 0.42, surface('#7a4b3a'), 'b');
    b.into = 'both';
    b.box(-1.5, 1.2, 4.06, 4.34, -0.95, 0.05, iron, 'b');
    b.into = 'near';
    for (const z of [-0.5, 0.5]) { b.box(3.1, 4.8, 4.34, 4.42, z - 0.05, z + 0.05, red); for (const x of [3.25, 4.65]) b.box(x - 0.07, x + 0.07, 4.0, 4.34, z - 0.07, z + 0.07, surface('#7a4b3a'), 'b'); }
    // (folded: its arms lie on the frame, the head between its ends)
    for (const z of [-0.28, 0.28]) b.beam([3.15, 4.45, z], [4.75, 4.45, z * 0.5], 0.025, red);
    for (const x of [3.3, 3.5]) b.box(x - 0.035, x + 0.035, 4.46, 4.5, -0.7, 0.7, red);
    return { geo: b.geometry(), len: RC, front: RC_PIVOT, rear: -RC_PIVOT, cab: true, doors: [], width: 1.55, box: { x0: -L, x1: L, y0: 0.2, y1: 4.1 } };
}

// ---- the coaches --------------------------------------------------------------------------------
const COACH = 26.4, PIVOT = 9.25, BODY = 12.62, END = 12.95, DOOR = 12.0;
const SIDE: Section = [[1.54, 1.05], [1.54, 3.34], [1.49, 3.52], [1.3, 3.82], [0.95, 4.09], [0.5, 4.27], [0, 4.33]];
const END_SIDE = SIDE.map(([z, y]) => [z * 0.86, y > 3.5 ? 3.5 + (y - 3.5) * 0.93 : y]) as Section;

type Kind = { wins: Win[]; /** what the shader takes it for (b.nose) */ look: number; doors: number[]; word?: Mark };
const row = (n: number, from: number, pitch: number, w: number, lo: number, hi: number): Win[] => Array.from({ length: n }, (_, i) => ({ x: from - i * pitch, w, lo, hi }));
/** 2nd class with an open saloon: 11 windows a side. */
const SEATS: Kind = { wins: row(11, 9.25, 1.85, 1.24, 2.1, 2.97), look: 0, doors: [1, -1] };
/** The coach with the lift for wheelchairs: its wide door where the first windows were. */
const LIFT: Kind = { wins: [...row(1, 6.9, 1, 1.24, 2.1, 2.97), ...row(2, 5.45, 0.95, 0.5, 2.1, 2.97), ...row(7, 3.2, 1.85, 1.24, 2.1, 2.97)], look: -3, doors: [1, -1] };
/** Compartments with beds: narrow windows in a smooth band, a door at one end. */
const SLEEPER: Kind = { wins: [...row(1, 10.1, 1, 0.7, 2.15, 2.97), ...row(12, 8.3, 1.52, 0.8, 2.15, 2.97)], look: -1, doors: [1], word: 'sovvagn' };
/** Couchettes: a wide window for each compartment, two small ones at the end without a door. */
const COUCHETTE: Kind = { wins: [...row(10, 9.0, 1.85, 1.1, 2.1, 2.92), ...row(2, -10.1, 1.55, 0.62, 2.1, 2.92)], look: -2, doors: [1], word: 'liggvagn' };

function coach(k: Kind): CarModel {
    const b = new CarBuilder(), L = COACH / 2;
    b.nose = k.look;
    const wins = [...k.wins, ...k.doors.map((e): Win => ({ x: e * DOOR, w: 0.56, lo: k.wins[0]!.lo, hi: k.wins[0]!.hi }))];
    hull(b, { x0: -BODY, x1: BODY, section: SIDE, doors: [], wins, cuts: [], paint: () => paint, far: { door: () => plain, rows: [1.3, 3.34, 3.82, 4.09] } });
    b.into = 'both';
    for (const e of [1, -1]) {
        // narrower towards the end, where the gangway is
        for (const s of [1, -1]) for (let i = 0; i + 1 < SIDE.length; i++) {
            const [za, ya] = SIDE[i]!, [zb, yb] = SIDE[i + 1]!, [wa, va] = END_SIDE[i]!, [wb, vb] = END_SIDE[i + 1]!;
            b.quad([e * BODY, ya, s * za], [e * END, va, s * wa], [e * END, vb, s * wb], [e * BODY, yb, s * zb], plain, [e * 0.4, (za - zb) * 2, s * (yb - ya + 0.05)]);
        }
        endWall(b, e * END, e as 1 | -1, END_SIDE, plain);
        b.box(Math.min(e * END, e * L), Math.max(e * END, e * L), 1.2, 3.42, -0.72, 0.72, surface('#26272b', RIBS), e > 0 ? 'r' : 'f');
        // the door's foot, with its steps inside, reaches below the side
        for (const s of [1, -1]) {
            b.quad([e * 11.42, 0.6, s * 1.54], [e * BODY, 0.6, s * 1.54], [e * BODY, 1.05, s * 1.54], [e * 11.42, 1.05, s * 1.54], paint, [0, 0, s]);
            for (const [x, o] of [[11.42, -1], [BODY, 1]] as const) b.quad([e * x, 0.6, s * 1.54], [e * x, 0.6, s * 0.9], [e * x, 1.05, s * 0.9], [e * x, 1.05, s * 1.54], plain, [e * o, 0, 0]);
        }
        buffers(b, e * END, e * L, false);
        b.into = 'near';
        for (const z of [-1, 1]) b.cylinder('x', e * (END + 0.02), 2.25, z * 1.12, 0.07, 0.03, 10, iron, tail);
        // the fan's grating under the eaves, and a hood on the roof
        for (const s of [1, -1]) onSide(b, SIDE, s, Math.min(e * 12.3, e * 12.6), Math.max(e * 12.3, e * 12.6), 3.24, 3.42, 0.01, grating);
        b.into = 'both';
        b.box(Math.min(e * 10.2, e * 11.5), Math.max(e * 10.2, e * 11.5), 4.22, 4.44, -0.5, 0.5, iron, 'b');
    }
    bogie(b, PIVOT, false); bogie(b, -PIVOT, true);
    // under the floor
    b.into = 'both';
    for (const [x0, x1, y, z0, z1] of [[2.6, 4.2, 0.42, 0.5, 1.36], [-3.6, -1.2, 0.5, -1.3, 1.3], [0, 1.4, 0.55, -1.36, -0.4]] as const) b.box(x0, x1, y, 1.05, z0, z1, UNDER, 't');

    b.into = 'near';
    for (const s of [1, -1]) {
        for (const e of k.doors) {
            mark(b, SIDE, s, 'sj', e * DOOR, 1.5, 0.4);
            // where the train goes, on the green sheet in the door's window
            onSide(b, SIDE, s, e * DOOR - 0.24, e * DOOR + 0.24, 2.18, 2.37, 0.012, green);
            onSide(b, SIDE, s, e * DOOR - 0.23, e * DOOR + 0.23, 2.23, 2.32, 0.016, surface('#1a9a55', SIGN, SJBLACK), [ROW.sign[0], 0, ROW.sign[1], 1]);
        }
        mark(b, SIDE, s, 'wings', s * -0.92, 1.5, 0.5);
        mark(b, SIDE, s, 'coachId', s * 9.4, 1.12, 0.13);
        if (k.word) mark(b, SIDE, s, k.word, k.doors.length > 1 ? s * 9.6 : 9.8, 1.5, 0.27);
        else mark(b, SIDE, s, 'class2', k === LIFT ? 10.5 : s * 10.5, 2.2, 0.62);
    }
    return { geo: b.geometry(), len: COACH, front: PIVOT, rear: -PIVOT, cab: false, doors: [], width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 4.35 } };
}

export const sj = { rc6, seats: () => coach(SEATS), lift: () => coach(LIFT), sleeper: () => coach(SLEEPER), couchette: () => coach(COUCHETTE) };
