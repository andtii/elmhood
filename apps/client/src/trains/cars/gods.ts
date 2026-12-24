// Freight trains: Green Cargo's Rd2 (an Rc2 done up, the body it shares with SJ's Rc6: rc.ts) and the wagons it
// pulls: steel coils under a tarpaulin, containers, timber. What they are made from and what is guessed:
// refs.md. When they run is made up: packages/protocol/src/freight.ts. They pass without stopping.
import { BARK as LOG, BOX, CarBuilder, MATT, NUMBER, PAINT, RIBS, SJBLACK, TAIL, surface, type Surface, type V3 } from './build.ts';
import { HEADEND, HEAD_, NUMBER_UV, ROOM, rc } from './rc.ts';
import { buffers, type Section } from './loco.ts';
import { BRAKE, CARD, DARK, LABEL, UNDER, bogie, endWall, fittings, hull, onSide, widthAt } from './shapes.ts';
import type { CarModel } from './car.ts';

// ---- the two words, as bent strokes ----------------------------------------------------------------
type P2 = [number, number];
/** Each letter's strokes, on a grid where a small letter is 3.8 wide and 5 high; they are drawn 0.95 thick, their corners cut. */
const L = 0.48, R = 3.32, B = 0.48, T = 4.52;
const LETTERS: Record<string, P2[][]> = {
    a: [[[L + 0.2, T], [R, T], [R, 0]], [[R, 2.7], [L, 2.7], [L, B], [R, B]]],
    c: [[[R, 3.4], [R, T], [L, T], [L, B], [R, B], [R, 1.6]]],
    e: [[[R, B], [L, B], [L, T], [R, T], [R, 2.4], [L, 2.4]]],
    g: [[[R, T], [L, T], [L, 0.9], [R, 0.9]], [[R, 5], [R, -1.6], [L, -1.6]]],
    n: [[[L, 0], [L, T], [R, T], [R, 0]]],
    o: [[[1.9, B], [R, B], [R, T], [L, T], [L, B], [1.9, B]]],
    r: [[[0.1, T], [1.5, T], [1.5, 0]], [[0.3, B], [3, B]], [[1.5, T], [R, T], [R, 3.3]]],
};
/** From one letter to the next. */
const PITCH = 4.85;

/** The corners of a stroke cut off, so that it bends as a round one. */
function cut(p: P2[]): P2[] {
    const out: P2[] = [p[0]!];
    for (let i = 1; i + 1 < p.length; i++) {
        const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!];
        for (const q of [a, c]) { const l = Math.hypot(q[0] - b[0], q[1] - b[1]), k = Math.min(0.75, l / 2) / l; out.push([b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]); }
    }
    out.push(p.at(-1)!);
    return out;
}
/** The quads of a word (`round`: its corners cut): [left, left, right, right] of each piece of its strokes, on the letters' grid. */
export function strokes(word: string, round = true): [P2, P2, P2, P2][] {
    const out: [P2, P2, P2, P2][] = [];
    [...word].forEach((ch, n) => {
        for (const s of LETTERS[ch]!) {
            const p = round ? cut(s) : s, side = p.map((_, i): P2 => {
                const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[Math.min(p.length - 1, i + 1)]!;
                const u = (q: P2, r: P2): P2 => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; };
                const d = i === 0 ? u(b, c) : u(a, b), e = i === p.length - 1 ? d : u(b, c), nx = -(d[1] + e[1]), ny = d[0] + e[0], l = Math.hypot(nx, ny), k = 0.475 / ((nx * -d[1] + ny * d[0]) / l);
                return [nx / l * k, ny / l * k];
            });
            for (let i = 0; i + 1 < p.length; i++) {
                const [a, b, f, g] = [p[i]!, p[i + 1]!, side[i]!, side[i + 1]!], x = n * PITCH;
                out.push([[a[0] + f[0] + x, a[1] + f[1]], [a[0] - f[0] + x, a[1] - f[1]], [b[0] - g[0] + x, b[1] - g[1]], [b[0] + g[0] + x, b[1] + g[1]]]);
            }
        }
    });
    return out;
}

/** A word on a surface: `at` gives the point for (u to the right, y up) as one looks at it. */
function write(b: CarBuilder, word: string, u0: number, y0: number, sx: number, sy: number, s: Surface, out: V3, at: (u: number, y: number) => V3, ys: number[] = [], round = true) {
    for (const q of strokes(word, round)) {
        const p = q.map(([x, y]): P2 => [u0 + x * sx, y0 + y * sy]) as [P2, P2, P2, P2];
        // an upright piece is cut where the side bends
        const t = ys.map((y) => (y - p[0][1]) / (p[3][1] - p[0][1])).filter((k) => Number.isFinite(k) && k > 0.02 && k < 0.98 && Math.abs(p[0][1] - p[1][1]) < 0.01).sort((a, c) => a - c);
        const mix = (a: P2, c: P2, k: number): V3 => at(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k);
        const ks = [0, ...t, 1];
        for (let i = 0; i + 1 < ks.length; i++) b.quad(mix(p[0], p[3], ks[i]!), mix(p[1], p[2], ks[i]!), mix(p[1], p[2], ks[i + 1]!), mix(p[0], p[3], ks[i + 1]!), s, out);
    }
}

// ---- the loco ----------------------------------------------------------------------------------------
const GREEN = '#2f8f35', INK = '#35363c';
const green = surface(GREEN, PAINT, SJBLACK), sill = surface('#3b3d43'), hood = surface('#2c2e34'), strip = surface('#d3d6d6');
const ink = surface(INK, PAINT, SJBLACK), white = surface('#e8eaea', PAINT, SJBLACK), flatInk = surface(INK), flatWhite = surface('#e8eaea');
const stripe = surface('#b3262b'), crate = surface('#33363b');

const rd2 = () => rc({
    body: green, sill, roof: hood, strip, plain: surface(GREEN), mirror: surface(GREEN),
    side(b, s) {
        const at = (u: number, y: number): V3 => [s * u, y, s * (widthAt(ROOM, y) + 0.013)], out: V3 = [0, 0, s];
        // (on the ribs, so it takes them too)
        b.into = 'both';
        write(b, 'green', -2.02, 2.72, 0.226, 0.176, ink, out, at);
        write(b, 'cargo', -1.1, 1.53, 0.226, 0.196, white, out, (u, y) => [s * u, y, s * (widthAt(ROOM, y) + 0.018)], [1.6]);
        b.into = 'near';
        onSide(b, ROOM, s, s * -1.2 - 0.27, s * -1.2 + 0.27, 1.2, 1.4, 0.013, { ...sill, kind: NUMBER }, NUMBER_UV);
        // the red stripe round the cabs
        for (const e of [1, -1]) {
            const x = [e * 5.1, e * 6.64].sort((a, c) => a - c) as [number, number];
            onSide(b, HEAD_, s, x[0], x[1], 2.46, 2.63, 0.012, stripe);
            const zs = [1, 0.97, 0.89, 0.81].map((w) => s * w * 1.55);
            for (let i = 0; i + 1 < zs.length; i++) b.quad(HEADEND.on(e, 2.46, zs[i]!), HEADEND.on(e, 2.46, zs[i + 1]!), HEADEND.on(e, 2.63, zs[i + 1]!), HEADEND.on(e, 2.63, zs[i]!), stripe, [e, 0, s]);
        }
    },
    front(b, e) {
        const at = (u: number, y: number): V3 => HEADEND.on(e, y, -e * u, 0.014);
        write(b, 'green', -0.33, 2.47, 0.0185, 0.0165, flatInk, [e, 0, 0], at, [], false);
        write(b, 'cargo', -0.23, 2.35, 0.0185, 0.0165, flatWhite, [e, 0, 0], at, [], false);
        // the cooler on the cab's roof
        b.into = 'both';
        b.box(Math.min(e * 5.3, e * 6.55), Math.max(e * 5.3, e * 6.55), 3.86, 4.42, -0.78, 0.78, crate, 'b');
        b.into = 'near';
    },
});

// ---- what the wagons share -------------------------------------------------------------------------
const tail = surface('#8a1a16', TAIL), yellow = surface('#e0b02e'), IRON = surface('#4a4744'), RUBBER = surface('#1d1d1f');
const WHEELS = { r: 0.46, frame: [0.42, 0.72] as [number, number], half: 0.9 };

/** The frame: a beam a side, deeper between the bogies, the bogies, buffers, and a red lamp at each corner. */
function frame(b: CarBuilder, len: number, pivot: number, top: number, s: Surface, from = pivot - 2.1) {
    const end = len / 2 - 0.62, flat = top - 0.2, deep = 0.56, to = from - 1;
    b.into = 'both';
    for (const z of [-1, 1]) {
        const o: V3 = [0, 0, z], w = z * 1.28;
        b.quad([-end, flat, w], [end, flat, w], [end, top, w], [-end, top, w], s, o);
        b.quad([-to, deep, w], [to, deep, w], [to, flat, w], [-to, flat, w], s, o);
        for (const e of [-1, 1]) b.tri([e * to, deep, w], [e * from, flat, w], [e * to, flat, w], s, o);
    }
    b.quad([-end, top, -1.28], [end, top, -1.28], [end, top, 1.28], [-end, top, 1.28], s, [0, 1, 0]);
    b.quad([-end, flat, -1.28], [end, flat, -1.28], [end, flat, 1.28], [-end, flat, 1.28], UNDER, [0, -1, 0]);
    for (const e of [-1, 1] as const) {
        b.into = 'both';
        b.quad([e * to, deep, -1.28], [e * to, deep, 1.28], [e * from, flat, 1.28], [e * from, flat, -1.28], UNDER, [e, -1, 0]);
        b.box(Math.min(e * end, e * (end - 0.12)), Math.max(e * end, e * (end - 0.12)), top - 0.36, top, -1.3, 1.3, s);
        buffers(b, e * end, e * len / 2);
        b.into = 'near';
        // the coupling and the brakes' hoses, which hang down to those of the next one
        b.beam([e * end, 0.98, 0], [e * (end + 0.34), 0.95, 0], 0.04, DARK); b.beam([e * (end + 0.3), 0.96, 0], [e * len / 2, 0.84, 0], 0.028, IRON);
        for (const z of [-0.38, 0.38]) { b.beam([e * end, 0.94, z], [e * (end + 0.26), 0.68, z * 0.9], 0.022, RUBBER); b.beam([e * (end + 0.26), 0.68, z * 0.9], [e * len / 2, 0.6, z * 0.8], 0.022, RUBBER); }
        for (const z of [-1, 1]) {
            b.cylinder('x', e * (end + 0.03), top - 0.1, z * 1.12, 0.075, 0.03, 10, DARK, tail);
            b.beam([e * (end - 0.5), top - 0.5, z * 1.33], [e * (end - 0.5), top + 0.02, z * 1.33], 0.018, yellow);
            b.beam([e * (end - 0.5), top - 0.5, z * 1.33], [e * (end - 0.1), top - 0.5, z * 1.33], 0.018, yellow);
        }
    }
    // its papers, the wheel of its brake and a few labels, where the beam is deep
    const px = to > 2 ? 2.6 : 0.6, my = (deep + top) / 2;
    fittings(b, [[1.28, 0.3], [1.28, 1.6]], s, [[CARD, px, my], [BRAKE, -px, my], [LABEL, px - 0.4, my + 0.06], [LABEL, end - 0.75, top - 0.1], [LABEL, 0.9 - end, top - 0.1]], { at: [], y0: 0, y1: 0 });
    bogie(b, pivot, false, WHEELS); bogie(b, -pivot, true, WHEELS);
}
const wagon = (b: CarBuilder, len: number, pivot: number, high: number): CarModel =>
    ({ geo: b.geometry(), len, front: pivot, rear: -pivot, cab: false, doors: [], width: 1.5, box: { x0: -len / 2, x1: len / 2, y0: 0.3, y1: high } });

// ---- coils under a tarpaulin (Shimmns) ---------------------------------------------------------------
const COIL = 12.04, HOOD: Section = [[1.5, 1.14], [1.5, 2.75], [1.43, 3.2], [1.22, 3.62], [0.86, 3.93], [0.45, 4.06], [0, 4.1]];
const HOOP = HOOD.map(([z, y]) => [z === 0 ? 0 : z + 0.05, y > 3 ? y + 0.05 : y]) as Section;
function coil(cloth: string, hoop: string, steel: string, board: string): CarModel {
    const b = new CarBuilder(), c = surface(cloth, PAINT, MATT), dark = surface(hoop), st = surface(steel), E = COIL / 2 - 0.72;
    frame(b, COIL, 3.5, 1.16, st, 2.1);
    b.into = 'both';
    hull(b, { x0: -E, x1: E, section: HOOD, doors: [], wins: [], paint: () => c, far: { door: () => c, rows: HOOD.map((p) => p[1]) } });
    for (const e of [1, -1] as const) {
        // the steel end wall, a little larger than the tarpaulin
        endWall(b, e * (E + 0.14), e, HOOP, st); endWall(b, e * E, -e as 1 | -1, HOOP, st);
        hull(b, { x0: Math.min(e * E, e * (E + 0.14)), x1: Math.max(e * E, e * (E + 0.14)), section: HOOP, doors: [], wins: [], paint: () => st, far: { door: () => st, rows: HOOP.map((p) => p[1]) } });
    }
    b.into = 'near';
    // the hoops the tarpaulin hangs on show through it
    for (let i = 1; i < 10; i++) {
        const x = -E + (i / 10) * 2 * E;
        for (const s of [1, -1]) { onSide(b, HOOD, s, x - 0.035, x + 0.035, 2.75, 4.06, 0.012, dark); onSide(b, HOOD, s, x - 0.02, x + 0.02, 1.2, 2.75, 0.012, dark); }
    }
    for (const s of [1, -1]) {
        for (const e of [1, -1]) {
            onSide(b, HOOD, s, e * (E - 0.62) - 0.42, e * (E - 0.62) + 0.42, 1.28, 2.5, 0.03, surface(board));
            b.box(e * (E + 0.07) - 0.1, e * (E + 0.07) + 0.1, 2.05, 2.16, s > 0 ? 1.5 : -1.64, s > 0 ? 1.64 : -1.5, yellow);
        }
    }
    // what is written on the boards
    fittings(b, [[1.532, 1.1], [1.532, 2.7]], surface(board), [1, -1].flatMap((e): [number, number, number][] => [[CARD, e * (E - 0.8), 1.56], [CARD, e * (E - 0.44), 1.56], [LABEL, e * (E - 0.62), 1.94], [LABEL, e * (E - 0.62), 2.12]]), { at: [], y0: 0, y1: 0 });
    return wagon(b, COIL, 3.5, 4.1);
}

// ---- containers on a Sgns ------------------------------------------------------------------------------
const FLAT = 19.74, FLAT_PIVOT = 7.1;
/** A box 9.125 m long, its sides corrugated, a smooth rail along every edge. */
function box(b: CarBuilder, x: number, colour: string, frameColour: string) {
    const h = 9.125 / 2, y0 = 1.18, y1 = 4.07, z = 1.25, wall = surface(colour, RIBS, BOX), rail = surface(frameColour), roof = surface(colour);
    b.into = 'both';
    b.box(x - h, x + h, y0, y1, -z, z, wall, 'tb');
    b.quad([x - h, y1, -z], [x + h, y1, -z], [x + h, y1, z], [x - h, y1, z], roof, [0, 1, 0]);
    b.quad([x - h, y0, -z], [x + h, y0, -z], [x + h, y0, z], [x - h, y0, z], DARK, [0, -1, 0]);
    b.into = 'near';
    for (const s of [1, -1]) {
        const a = s > 0 ? z - 0.05 : -z - 0.02, c = s > 0 ? z + 0.02 : -z + 0.05;
        b.box(x - h - 0.02, x + h + 0.02, y0, y0 + 0.15, a, c, rail); b.box(x - h - 0.02, x + h + 0.02, y1 - 0.09, y1 + 0.02, a, c, rail);
        for (const e of [1, -1]) b.box(Math.min(x + e * h, x + e * (h - 0.16)) - 0.02, Math.max(x + e * h, x + e * (h - 0.16)) + 0.02, y0 + 0.15, y1 - 0.09, a, c, rail);
        // its number, written upwards, and a yellow plate
        for (let i = 0; i < 9; i++) if (i !== 4) b.box(x + s * 3.72 - 0.05, x + s * 3.72 + 0.05, 3.62 - i * 0.14, 3.71 - i * 0.14, s > 0 ? z : -z - 0.015, s > 0 ? z + 0.015 : -z, surface('#d5d4ce'));
    }
    fittings(b, [[z + 0.004, 1.2], [z + 0.004, 4]], surface(colour), [[CARD, x - 3.1, 1.75], [LABEL, x - 2.8, 1.62], [LABEL, x - 2.8, 1.78], [LABEL, x + 3.1, 1.5]], { at: [], y0: 0, y1: 0 });
    for (const e of [1, -1]) {
        // the doors' bars (one end of a real one; here both)
        for (const u of [-0.75, -0.3, 0.3, 0.75]) b.beam([x + e * (h + 0.03), y0 + 0.12, u], [x + e * (h + 0.03), y1 - 0.1, u], 0.02, rail);
        b.box(x + e * h - 0.02, x + e * h + 0.02, y0, y0 + 0.15, -z, z, rail); b.box(x + e * h - 0.02, x + e * h + 0.02, y1 - 0.09, y1 + 0.02, -z, z, rail);
    }
}
function containers(a: [string, string], c: [string, string]): CarModel {
    const b = new CarBuilder();
    frame(b, FLAT, FLAT_PIVOT, 1.155, surface('#b9b7ad'));
    box(b, 4.66, ...a); box(b, -4.66, ...c);
    b.into = 'near';
    for (const z of [-1, 1]) for (const x of [-3.4, -1.7, 0, 1.7, 3.4]) b.box(x - 0.04, x + 0.04, 0.56, 0.96, z * 1.28 - 0.03, z * 1.28 + 0.03, surface('#8b4a33'));
    return wagon(b, FLAT, FLAT_PIVOT, 4.1);
}

// ---- timber --------------------------------------------------------------------------------------------
const BARK = ['#7a5237', '#6b4a35', '#8a6142', '#74503a'].map((c) => surface(c, PAINT, LOG)), CUT = ['#d9ac6f', '#cf9d5e', '#e0b87e'].map((c) => surface(c, PAINT, LOG));
/** One pile, 5.4 m long, its middle at x: logs lying along the wagon, held by three stakes a side. */
function pile(b: CarBuilder, x: number, seed: number) {
    const r = 0.145, half = 2.7, rows = 9, y0 = 1.3, n = 8;
    const pick = (i: number) => (i * 7919 + seed * 104729) % 1009;
    b.into = 'near';
    for (let j = 0; j < rows; j++) {
        const many = j % 2 ? n - 1 : n, y = y0 + r + j * r * 1.74;
        for (let i = 0; i < many; i++) {
            const k = pick(j * 16 + i), z = (i - (many - 1) / 2) * 2 * r * 1.04, q = r * (0.86 + (k % 10) / 60), long = half - (k % 7) * 0.035;
            // (only what can be seen: the outer logs, the top ones, everyone's ends)
            const pt = (a: number, e: number): V3 => [x + e * long, y + Math.sin(a) * q, z + Math.cos(a) * q], wood = BARK[k % 4]!, end = CUT[k % 3]!;
            const edge = i === 0 || i === many - 1, top = j >= rows - 1;
            for (let f = 0; f < 6; f++) {
                const a = (f / 6) * Math.PI * 2, c = ((f + 1) / 6) * Math.PI * 2, m = (a + c) / 2, up = Math.sin(m), out = Math.cos(m) * (z || 1);
                if ((edge && out > -0.02 && up > -0.9) || (top && up > 0.1)) b.quad(pt(a, -1), pt(c, -1), pt(c, 1), pt(a, 1), wood, [0, up, Math.cos(m)]);
            }
            for (const e of [-1, 1]) b.logEnd(x + e * long, y, z, q, e, 6, end);
        }
    }
    // dark between the logs
    b.box(x - half + 0.25, x + half - 0.25, y0, y0 + rows * r * 1.74 - 0.1, -1.0, 1.0, surface('#3a2c22', PAINT, MATT), 'b');
    b.into = 'far';
    const t = y0 + rows * r * 1.74 + 0.05;
    b.box(x - half, x + half, y0, t, -1.17, 1.17, BARK[1]!, 'bfr');
    for (const e of [-1, 1]) b.quad([x + e * half, y0, -1.17], [x + e * half, y0, 1.17], [x + e * half, t, 1.17], [x + e * half, t, -1.17], CUT[1]!, [e, 0, 0]);
    b.into = 'both';
    for (const s of [-1, 1]) for (const u of [-2, 0, 2]) {
        const z = s * 1.3;
        b.box(x + u - 0.07, x + u + 0.07, 1.16, 3.86, Math.min(z - s * 0.07, z + s * 0.06), Math.max(z - s * 0.07, z + s * 0.06), yellow, 'b');
    }
}
function timber(): CarModel {
    const b = new CarBuilder();
    frame(b, FLAT, FLAT_PIVOT, 1.155, surface('#8e3a3c'));
    [-6.05, 0, 6.05].forEach((x, i) => pile(b, x, i + 1));
    // the gates at the ends
    for (const e of [-1, 1]) {
        const x = e * 8.98;
        b.into = 'near';
        for (let i = 0; i <= 8; i++) b.beam([x, 1.16, -1.2 + i * 0.3], [x, 3.8, -1.2 + i * 0.3], i % 8 ? 0.02 : 0.05, yellow);
        for (const y of [2.1, 3, 3.8]) b.beam([x, y, -1.22], [x, y, 1.22], 0.045, yellow);
        b.into = 'far';
        for (const z of [-1.2, 0, 1.2]) b.beam([x, 1.16, z], [x, 3.8, z], 0.05, yellow);
        b.beam([x, 3.8, -1.22], [x, 3.8, 1.22], 0.06, yellow);
    }
    return wagon(b, FLAT, FLAT_PIVOT, 3.9);
}

const OXIDE: [string, string] = ['#7c3a30', '#63302a'], BLUE: [string, string] = ['#3a4254', '#30374a'];
export const gods = {
    rd2,
    coilRed: () => coil('#8f3a31', '#7c302a', '#a42a26', '#a5332c'),
    coilBlue: () => coil('#3c4654', '#333c49', '#a42a26', '#2f4f86'),
    boxRed: () => containers(OXIDE, ['#86382f', '#6b2d27']),
    boxMixed: () => containers(BLUE, OXIDE),
    timber,
};
