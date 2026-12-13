// Snälltåget: a red Vectron and white coaches with red ends, words in colours along their sides, one
// of them all red with the restaurant. What they are made from and what is guessed: refs.md. The
// loco's front, doors and lamps are the shader's: `vectron` in material.ts. It passes Älmhult
// without stopping, so its doors are painted and never open.
import { CarBuilder, MARK, NUMBER, PAINT, RIBS, SNALL, TAIL, WORD, surface, type Surface, type V3 } from './build.ts';
import { ROW, SNALL_RED, SNALL_WHITE, uvOf, type Mark } from './atlas.ts';
import { Front, buffers, folded, mark, type Section } from './loco.ts';
import { DARK, STEEL, UNDER, bogie, endWall, hull, onSide, pantograph, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const red = surface(SNALL_RED, PAINT, SNALL), white = surface(SNALL_WHITE), plainRed = surface(SNALL_RED);
const sill = surface('#474c50'), hood = surface('#565c60'), iron = surface('#26282c'), roof = surface('#8c9398'), grating = surface('#3a3e42', RIBS);
const rail = surface('#a9adaf'), tail = surface('#8a1a16', TAIL);
const INK = { red: '#d3222c', blue: '#2f5fae', green: '#2fb45c', pink: '#e4568c', yellow: '#f2d21f', white: '#eceeee' };
const NUMBER_UV: [number, number, number, number] = [ROW.number[0], 0, ROW.number[1], 1];

/** A word on one side from `left` (metres to the right of the car's middle, as one stands and looks at
 *  it), `w` wide and `h` high from y up. Where it reaches up between the windows it leaves them free. */
function word(b: CarBuilder, section: Section, s: number, m: Mark, left: number, w: number, y: number, h: number, ink: string, wins: Win[] = []) {
    const look: Surface = surface(ink, WORD, SNALL), uv = uvOf(m), right = left + w;
    const piece = (a: number, c: number, y0: number, y1: number) => {
        if (c - a < 0.01 || y1 - y0 < 0.01) return;
        const u = (r: number) => uv[0] + (uv[2] - uv[0]) * (r - left) / w, v = (t: number) => uv[1] + (uv[3] - uv[1]) * (t - y) / h;
        onSide(b, section, s, s > 0 ? a : -c, s > 0 ? c : -a, y0, y1, 0.01, look, [u(a), v(y0), u(c), v(y1)]);
    };
    const lo = Math.min(y + h, ...wins.map((q) => q.lo - 0.02));
    piece(left, right, y, lo);
    let at = left;
    for (const q of wins.map((q) => ({ r: s * q.x, w: q.w / 2 + 0.02 })).sort((p, q) => p.r - q.r)) {
        piece(at, Math.min(right, q.r - q.w), lo, y + h);
        at = Math.max(at, q.r + q.w);
    }
    piece(at, right, lo, y + h);
}

// ---- the loco: Siemens Vectron --------------------------------------------------------------------
const LEN = 18.98, PIVOT = 4.75, FRONT = LEN / 2 - 0.62, CAB = 4.85, BAND = 1.44;
/** Between the cabs: the hoods on the roof slope in from the side's upper edge. */
const ROOM: Section = [[1.5, 0.92], [1.506, BAND], [1.506, 3.34], [1.45, 3.37], [1.16, 3.93], [0.8, 4.0], [0, 4.02]];
const HEAD: Section = [[1.506, BAND], [1.506, 3.0], [1.47, 3.36], [1.42, 3.56], [1.34, 3.74], [1.22, 3.9], [1.05, 4.03], [0.8, 4.13], [0.45, 4.2], [0, 4.22]];
const nose = new Front(FRONT, CAB, HEAD,
    [[BAND, 0.02], [2.4, 0], [2.55, 0.05], [2.72, 0.14], [3.78, 0.78], [4.0, 1.0], [4.1, 1.2], [4.17, 1.5], [4.22, 2.1]],
    [[0, 0], [0.5, 0.03], [0.76, 0.1], [0.88, 0.2], [0.96, 0.4], [1, 0.72]]);

function cab(b: CarBuilder, e: 1 | -1) {
    b.into = 'near'; nose.skin(b, e, [BAND, 1.8, 2.4, 2.55, 2.72, 3, 3.36, 3.56, 3.74, 3.9, 4.03, 4.13, 4.2, 4.22], nose.plan, red);
    b.into = 'far'; nose.skin(b, e, [BAND, 2.5, 3.36, 3.74, 4.03, 4.22], [0, 2, 4, 5].map((i) => nose.plan[i]!), red);
    b.into = 'both';
    // the frame under the cab, with the beam and its two blocks in front
    const at = (x: number) => e * x, box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Surface, skip = '') => b.box(Math.min(at(x0), at(x1)), Math.max(at(x0), at(x1)), y0, y1, z0, z1, s, skip);
    box(CAB, FRONT - 0.35, 0.92, BAND, -1.5, 1.5, sill);
    for (const z of [-1, 1]) box(FRONT - 1.05, FRONT + 0.1, 0.5, BAND + 0.03, z > 0 ? 0.5 : -1.5, z > 0 ? 1.5 : -0.5, sill);
    buffers(b, e * (FRONT + 0.1), e * LEN / 2, [0.33, 0.22]);
    // the plough, its lower edge bare metal
    const p = (z: number, y: number, x = 0): V3 => [at(FRONT + 0.12 - Math.abs(z) * 0.18 + x), y, z];
    for (const z of [-1, 1]) {
        b.quad(p(0, 0.42), p(z * 1.18, 0.42), p(z * 1.3, 0.72, -0.12), p(0, 0.72, -0.12), UNDER, [e, 0.2, 0]);
        b.quad(p(0, 0.16, 0.06), p(z * 1.1, 0.16, 0.06), p(z * 1.18, 0.42), p(0, 0.42), STEEL, [e, 0.2, 0]);
    }
    box(FRONT - 0.5, FRONT - 0.12, 0.6, 1.0, -0.5, 0.5, UNDER);
    b.into = 'near';
    box(FRONT - 0.4, FRONT, 0.95, 1.4, -0.5, 0.5, iron);
    box(FRONT - 0.1, FRONT + 0.42, 0.98, 1.14, -0.08, 0.08, STEEL);   // the hook
    for (const z of [-1, 1]) {
        // steps in the blocks, hoses, the two wipers with their motors
        box(FRONT - 0.85, FRONT - 0.2, 0.62, 0.84, z > 0 ? 1.44 : -1.506, z > 0 ? 1.506 : -1.44, DARK); box(FRONT - 0.85, FRONT - 0.2, 1.0, 1.22, z > 0 ? 1.44 : -1.506, z > 0 ? 1.506 : -1.44, DARK);
        b.beam(nose.on(e, 1.5, z * 0.42, 0.12), [at(FRONT + 0.28), 0.95, z * 0.36], 0.03, iron); b.beam([at(FRONT + 0.28), 0.95, z * 0.36], [at(FRONT + 0.05), 1.12, z * 0.14], 0.03, iron);
        const foot = nose.on(e, 2.6, z * 0.24, 0.07), tip = nose.on(e, 3.28, z * 0.14, 0.07);
        for (const d of [0, 0.07]) b.beam([foot[0], foot[1], foot[2] + z * d * 2], [tip[0], tip[1], tip[2] + z * d], 0.014, DARK);
        b.beam(nose.on(e, 2.92, z * 0.14, 0.05), nose.on(e, 3.62, z * 0.14, 0.05), 0.018, DARK);
        b.box(foot[0] - 0.05, foot[0] + 0.05, 2.5, 2.64, foot[2] - 0.06, foot[2] + 0.06, DARK);
        // the rail round the corner, those beside the door
        b.beam(nose.on(e, 1.62, z * 1.47, 0.06), nose.on(e, 2.5, z * 1.47, 0.06), 0.018, plainRed);
        for (const x of [5.42, 6.38]) { b.beam([at(x), 1.2, z * 1.56], [at(x), 2.95, z * 1.56], 0.02, rail); for (const y of [1.25, 2.9]) b.box(at(x) - 0.03, at(x) + 0.03, y, y + 0.05, z > 0 ? 1.49 : -1.57, z > 0 ? 1.57 : -1.49, rail); }
        // the ladder under it, a camera behind it
        for (const x of [5.66, 6.14]) b.beam([at(x), 0.42, z * 1.46], [at(x), 0.95, z * 1.46], 0.025, sill);
        for (const y of [0.42, 0.7]) box(5.66, 6.14, y, y + 0.04, z > 0 ? 1.3 : -1.5, z > 0 ? 1.5 : -1.3, rail);
        box(5.64, 6.16, 1.05, 1.28, z > 0 ? 1.49 : -1.505, z > 0 ? 1.505 : -1.49, DARK);
        box(5.16, 5.24, 2.92, 3.12, z > 0 ? 1.5 : -1.6, z > 0 ? 1.6 : -1.5, rail);
    }
    // the S between the grilles, and the number at the lid's corner
    const w = 0.13;
    nose.wrap(b, e, e * w, -e * w, 1.78, 2.06, uvOf('snallS'), { ...red, kind: MARK }, 1);
    nose.wrap(b, e, -e * 0.52, -e * 1.04, 2.2, 2.39, NUMBER_UV, { ...red, kind: NUMBER }, 4);
    b.into = 'both';
}

function vectron(): CarModel {
    const b = new CarBuilder(), L = LEN / 2;
    b.nose = FRONT;
    hull(b, { x0: -CAB, x1: CAB, section: ROOM, doors: [], wins: [], paint: (_x, y) => y < BAND ? sill : y < 3.35 ? red : hood, far: { door: () => red, rows: [BAND, 3.37, 3.93] } });
    b.into = 'both';
    for (const e of [1, -1] as const) {
        endWall(b, e * CAB, -e as 1 | -1, HEAD.slice(2) as Section, plainRed);
        endWall(b, e * CAB, e, ROOM.slice(1) as Section, plainRed);   // (the side is a little wider than the cab's roof there)
        cab(b, e);
    }
    const loco = { r: 0.645, frame: [0.5, 0.86] as [number, number], half: 1.5 };
    bogie(b, PIVOT, false, loco); bogie(b, -PIVOT, true, loco);
    b.into = 'both';
    b.box(-2.3, 2.3, 0.4, 0.95, -1.34, 1.34, UNDER, 't');

    for (const s of [1, -1]) {
        b.into = 'both';
        for (const left of [-4.45, -1.3, 1.85]) word(b, ROOM, s, 'loket', left, 2.6, 1.95, 0.8, INK.white);
        b.into = 'near';
        for (const left of [-4.45, -0.4, 3.65]) word(b, ROOM, s, 'snalltaget', left, 0.72, 1.66, 0.17, INK.white);
        for (const e of [1, -1]) {
            word(b, HEAD, s, 'snalltaget', s * e * 5.9 - 0.3, 0.6, 1.98, 0.15, INK.white);
            mark(b, HEAD, s, 'snallS', e * 5.9, 2.17, 0.15, red);
        }
        // the gutter, and the hoods' panels with gratings
        b.box(-CAB, CAB, 3.31, 3.37, s > 0 ? 1.49 : -1.54, s > 0 ? 1.54 : -1.49, iron);
        for (const [x, w, g] of [[4.0, 0.62, 1], [2.55, 0.62, 1], [0.7, 0.9, 0], [-1.3, 0.9, 0], [-2.9, 0.55, 1], [-4.15, 0.5, 1]] as const) onSide(b, ROOM, s, x - w, x + w, 3.46, 3.84, 0.015, g ? grating : surface('#63696d'));
    }
    // the roof: the pantograph behind is up, the one in front down, the line between them
    b.into = 'near';
    pantograph(b, -4.4, 4.02, 1, '#8d2a28');
    folded(b, 4.2, 4.14, 1, surface('#3b3e42'));
    b.beam([-3.4, 4.38, 0.3], [3.3, 4.38, 0.3], 0.025, STEEL);
    for (const x of [-2.4, 0, 2.4]) b.box(x - 0.07, x + 0.07, 4.0, 4.36, 0.23, 0.37, surface('#7a4b3a'), 'b');
    b.box(-1.2, 0.6, 4.0, 4.2, -0.8, -0.1, iron, 'b');
    return { geo: b.geometry(), len: LEN, front: PIVOT, rear: -PIVOT, cab: true, doors: [], width: 1.506, box: { x0: -L, x1: L, y0: 0.16, y1: 4.22 } };
}

// ---- the coaches ----------------------------------------------------------------------------------
const COACH = 26.4, AXIS = 9.5, SIDE_END = 11.85, END = 12.95, DOOR = 12.42;
const SIDE: Section = [[1.41, 1.05], [1.41, 1.28], [1.41, 3.42], [1.34, 3.6], [1.12, 3.83], [0.7, 3.99], [0, 4.05]];
/** The ends, where the doors are, are set in. */
const END_SIDE: Section = SIDE.map(([z, y]) => [z * 0.9, y]);

type Kind = { wins: Win[]; /** which of them open: a bar across */ split: number[]; red?: boolean; /** what, from where, how wide, how high, in which colour */ words: [Mark, number, number, number, string][] };
const row = (n: number, from: number, pitch: number, w: number): Win[] => Array.from({ length: n }, (_, i) => ({ x: from - i * pitch, w, lo: 2.2, hi: 3.26 }));
const WINS = [...row(13, 10.8, 1.73, 1.13), ...row(1, -11.25, 1, 0.56)], SPLIT = [0, 1, 11, 12];
const NAME = 3.28;
/** The name over and over, in all the colours. */
const NAMES: Kind = { wins: WINS, split: SPLIT, words: ['red', 'blue', 'green', 'pink', 'yellow', 'blue', 'red'].map((c, i) => ['snalltaget', -11.45 + i * NAME, 2.75, 0.62, INK[c as keyof typeof INK]]) };
/** Towns it goes to, reaching up between the windows. */
const TOWNS: Kind = { wins: WINS, split: SPLIT, words: [['are', -9.55, 2.1, 1.02, INK.blue], ['stockholm', -6.4, 6.2, 0.86, INK.green], ['malmo', 0.9, 3.75, 1.02, INK.pink], ['berlin', 5.85, 3.95, 0.86, INK.yellow]] };
/** The restaurant: the kitchen's small window, the guests' along the other half. */
const KROG: Kind = { wins: [...row(1, 10.6, 1, 1.13), { x: 7.4, w: 0.8, lo: 2.78, hi: 3.2 }, ...row(8, 2.9, 1.73, 1.13)], split: [0, 2, 9], red: true, words: [-9.4, -4.7, 0, 4.7].map((x) => ['krogen', x, 4.2, 0.98, INK.white]) };

function coach(k: Kind): CarModel {
    const b = new CarBuilder(), L = COACH / 2, body = k.red ? plainRed : white, top = k.red ? plainRed : roof;
    b.nose = k.red ? -1 : 0;
    hull(b, { x0: -SIDE_END, x1: SIDE_END, section: SIDE, doors: [], wins: k.wins, paint: (_x, y) => y < 1.28 ? sill : y < 3.42 ? body : top, far: { door: () => body, rows: [1.28, 3.42, 3.83] } });
    for (const e of [1, -1]) {
        b.into = 'both';
        const at = (x0: number, x1: number): [number, number] => [Math.min(e * x0, e * x1), Math.max(e * x0, e * x1)];
        for (const s of [1, -1]) {
            // the set-in end with its red door, under the same roof
            b.quad([e * SIDE_END, 0.62, s * END_SIDE[0]![0]], [e * END, 0.62, s * END_SIDE[0]![0]], [e * END, 3.42, s * END_SIDE[0]![0]], [e * SIDE_END, 3.42, s * END_SIDE[0]![0]], plainRed, [0, 0, s]);
            b.quad([e * SIDE_END, 1.05, s * 1.41], [e * SIDE_END, 1.05, s * 1.2], [e * SIDE_END, 3.42, s * 1.2], [e * SIDE_END, 3.42, s * 1.41], plainRed, [e, 0, 0]);
            b.quad([e * SIDE_END, 3.42, s * 1.41], [e * END, 3.42, s * 1.41], [e * END, 3.42, s * 1.2], [e * SIDE_END, 3.42, s * 1.2], plainRed, [0, -1, 0]);
            for (let i = 2; i + 1 < SIDE.length; i++) {
                const [za, ya] = SIDE[i]!, [zb, yb] = SIDE[i + 1]!;
                b.quad([e * SIDE_END, ya, s * za], [e * END, ya, s * za], [e * END, yb, s * zb], [e * SIDE_END, yb, s * zb], top, [0, za - zb, s * (yb - ya)]);
            }
        }
        endWall(b, e * END, e as 1 | -1, END_SIDE.slice(0, 3) as Section, plainRed);
        endWall(b, e * END, e as 1 | -1, SIDE.slice(2) as Section, top);
        b.box(...at(END, L), 1.15, 3.35, -0.7, 0.7, surface('#26272b', RIBS), e > 0 ? 'r' : 'f');
        buffers(b, e * END, e * L);
        b.into = 'near';
        for (const s of [1, -1]) {
            const z = (d: number) => s * (END_SIDE[0]![0] + d);
            const side = (x0: number, x1: number, y0: number, y1: number, d: number, p: Surface) => b.quad([e * x0, y0, z(d)], [e * x1, y0, z(d)], [e * x1, y1, z(d)], [e * x0, y1, z(d)], p, [0, 0, s]);
            // the door: its outline, its window, the fold down its middle, its rail; steps under it
            for (const x of [11.98, 12.84]) side(x, x + 0.025, 1.1, 3.36, 0.004, DARK);
            side(DOOR - 0.01, DOOR + 0.01, 1.1, 3.36, 0.004, DARK);
            side(12.1, 12.36, 2.05, 3.16, 0.006, DARK); side(12.49, 12.75, 2.05, 3.16, 0.006, DARK);
            b.beam([e * 11.93, 1.3, z(0.06)], [e * 11.93, 2.3, z(0.06)], 0.018, rail);
            for (const y of [0.42, 0.66]) b.box(...at(12.05, 12.8), y, y + 0.04, s > 0 ? 1.1 : -1.38, s > 0 ? 1.38 : -1.1, rail);
        }
        for (const z of [-1, 1]) b.cylinder('x', e * (END + 0.02), 2.9, z * 0.98, 0.08, 0.03, 10, iron, tail);
    }
    bogie(b, AXIS, false); bogie(b, -AXIS, true);
    b.into = 'both';
    for (const [x0, x1, y, z0, z1] of [[2.4, 5.2, 0.46, -1.28, 1.28], [-3.9, -1.0, 0.5, -1.28, 1.28], [-0.3, 1.6, 0.6, -1.28, -0.3]] as const) b.box(x0, x1, y, 1.05, z0, z1, UNDER, 't');
    for (const s of [1, -1]) {
        b.into = 'both';
        for (const [m, x, w, h, ink] of k.words) word(b, SIDE, s, m, x, w, 1.52, h, ink, k.wins.filter((q) => q.lo < 2.5));
        // the bar across the windows that open
        b.into = 'near';
        for (const i of k.split) { const q = k.wins[i]!; onSide(b, SIDE, s, q.x - q.w / 2 + 0.05, q.x + q.w / 2 - 0.05, 2.9, 2.94, 0.008, rail); }
    }
    return { geo: b.geometry(), len: COACH, front: AXIS, rear: -AXIS, cab: false, doors: [], width: 1.41, box: { x0: -L, x1: L, y0: 0.2, y1: 4.05 } };
}

export const snalltaget = { vectron, names: () => coach(NAMES), towns: () => coach(TOWNS), krog: () => coach(KROG) };
