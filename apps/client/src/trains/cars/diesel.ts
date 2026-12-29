// The diesel loco of the freight trains on the branch to Olofström, which has no wire: Green Cargo's Td, a T44
// done up (two hoods on a frame, the cab between them, nearer the front). Sources and what is guessed: refs.md.
import { CarBuilder, HEAD, NUMBER, RIBS, STRIPES, surface, type Surface, type V3 } from './build.ts';
import { buffers, type Section } from './loco.ts';
import { DARK, UNDER, bogie, endWall, hull, onSide, widthAt } from './shapes.ts';
import { NUMBER_UV } from './rc.ts';
import { GREEN, INK, write } from './words.ts';
import type { CarModel } from './car.ts';

const LEN = 15.4, PIVOT = 4.2, END = LEN / 2 - 0.62, DECK = 1.46;
/** Where the hoods end, and the cab between them. */
const REAR = -6.35, CAB0 = 0.1, CAB1 = 2.7, FRONT = 6.35, STRIPE = 3.3, LINE = STRIPE + 0.06;

const green = surface(GREEN), dark = surface('#2b303b'), white = surface('#e4e6e4'), frame = surface('#5b5f63'), louvre = surface('#256f2b', RIBS), grille = surface('#1f2a22', RIBS);
const ink = surface(INK), band = surface('#b3262b'), sign = surface('#d8662a');
const red = surface('#a82a24'), yellow = surface('#e2b32c'), iron = surface('#26282c');
const chrome = surface('#b9bcbe'), glow = surface('#e8eaea', HEAD), dull = surface('#8f9396');

const HOOD: Section = [[1.32, DECK], [1.32, 3.36], [1.2, 3.56], [0.8, 3.64], [0, 3.66]];
const CAB: Section = [[1.5, DECK], [1.5, STRIPE], [1.3, 3.98], [1.12, 4.16], [0, 4.24]];
const paint = (_x: number, y: number): Surface => (y < STRIPE ? green : y < LINE ? white : dark);
const rows = [STRIPE, LINE];

/** A length of hood or cab, closed at both ends. */
function body(b: CarBuilder, x0: number, x1: number, section: Section, wins: { x: number; w: number; lo: number; hi: number }[] = []) {
    hull(b, { x0, x1, section, doors: [], wins, rows, paint, far: { door: () => green, rows: [...rows, section[2]![1]] } });
    b.into = 'both';
    for (const [x, e] of [[x1, 1], [x0, -1]] as const) {
        const at = (lo: number, hi: number): Section => [[widthAt(section, lo), lo], ...section.filter(([, y]) => y > lo && y < hi), [widthAt(section, hi), hi]];
        endWall(b, x, e, at(DECK, STRIPE), green);
        endWall(b, x, e, at(STRIPE, LINE), white);
        endWall(b, x, e, at(LINE, section.at(-1)![1]), dark);
    }
}

export function diesel(): CarModel {
    const b = new CarBuilder();
    body(b, REAR, CAB0, HOOD);
    body(b, CAB1, FRONT, HOOD);
    body(b, CAB0, CAB1, CAB, [{ x: 0.85, w: 0.95, lo: 3.42, hi: 3.92 }, { x: 1.95, w: 0.95, lo: 3.42, hi: 3.92 }]);

    // the frame it all stands on, and the tanks under it
    b.into = 'both';
    b.box(-END, END, 1.18, DECK, -1.5, 1.5, frame);
    b.box(-1.9, 1.9, 0.5, 1.18, -1.2, 1.2, UNDER, 't');
    bogie(b, PIVOT, false, { r: 0.515, frame: [0.5, 0.82] }); bogie(b, -PIVOT, true, { r: 0.515, frame: [0.5, 0.82] });
    b.into = 'near';
    for (const z of [-1, 1]) for (const x of [-0.85, 0.75]) b.cylinder('z', x, 0.82, z * 1.2, 0.34, 0.16, 12, iron, frame);

    for (const e of [1, -1] as const) {
        const end = e > 0 ? FRONT : REAR;
        b.into = 'both';
        b.box(Math.min(e * END, e * (END - 0.14)), Math.max(e * END, e * (END - 0.14)), 0.78, DECK, -1.5, 1.5, frame);
        buffers(b, e * END, e * LEN / 2);
        // the plough, its edge striped
        for (const s of [1, -1]) {
            const tip = e * (END + 0.16), back = e * (END - 0.3);
            b.quad([tip, 0.3, 0.04 * s], [back, 0.3, 1.3 * s], [back, 0.78, 1.3 * s], [tip, 0.78, 0.04 * s], red, [e, 0, 0.5 * s]);
            b.quad([tip + e * 0.04, 0.18, 0.04 * s], [back + e * 0.04, 0.18, 1.3 * s], [back, 0.3, 1.3 * s], [tip, 0.3, 0.04 * s], surface('#e2b32c', STRIPES), [e, 0, 0.5 * s]);
        }
        b.into = 'near';
        // lamps: two with a red one between them at the top of the hood, two low on it
        const lamp = (y: number, z: number, r: number, s: Surface) => {
            b.cylinder('x', end + e * 0.03, y, z, r * 1.18, 0.05, 12, iron, chrome);
            b.cylinder('x', end + e * 0.085, y, z, r, 0.008, 12, s);
        };
        for (const z of [-1, 1]) { lamp(3.4, z * 0.3, 0.12, e > 0 ? glow : dull); lamp(2.1, z * 1.08, 0.11, e > 0 ? glow : dull); }
        lamp(3.4, 0, 0.09, red);
        b.beam([end + e * 0.02, 1.5, 0], [end + e * 0.02, 2.1, 0], 0.012, iron);
        for (const z of [-0.95, 0, 0.95]) b.box(Math.min(e * END, e * (END + 0.012)), Math.max(e * END, e * (END + 0.012)), 1.2, 1.4, z - 0.13, z + 0.13, sign);
        // its name and its number, as one looks at it
        const on = (u: number, y: number): V3 => [end + e * 0.016, y, -e * u], out: V3 = [e, 0, 0];
        write(b, 'green', -0.5, 2.5, 0.036, 0.036, ink, out, on, [], false);
        write(b, 'cargo', -0.33, 2.26, 0.036, 0.036, white, out, on, [], false);
        b.sheet([on(-0.34, 2.86), on(0.34, 2.86), on(0.34, 3.1), on(-0.34, 3.1)], NUMBER_UV, { ...green, kind: NUMBER }, out);
        // the platform's rail, and the steps up to it at the corners
        const x = e * (END - 0.06);
        for (const z of [-1, 1]) {
            b.beam([x, DECK, z * 0.45], [x, 2.5, z * 0.45], 0.02, yellow); b.beam([x, DECK, z * 1.42], [x, 2.5, z * 1.42], 0.02, yellow);
            for (const y of [2, 2.5]) b.beam([x, y, z * 0.45], [x, y, z * 1.42], 0.02, yellow);
            for (const y of [0.55, 0.85, 1.15]) b.box(Math.min(x - e * 0.5, x - e * 0.05), Math.max(x - e * 0.5, x - e * 0.05), y, y + 0.04, z > 0 ? 1.28 : -1.56, z > 0 ? 1.56 : -1.28, yellow);
        }
    }
    // (far off a little larger: a lamp is what one sees of a train at night)
    b.into = 'far';
    for (const z of [-1, 1]) for (const [y, w] of [[3.4, 0.3], [2.1, 1.08]] as const) b.box(FRONT - 0.02, FRONT + 0.09, y - 0.13, y + 0.13, z * w - 0.13, z * w + 0.13, glow, 'r');

    // the windscreens over the hoods, with their wipers
    for (const [x, e] of [[CAB1, 1], [CAB0, -1]] as const) for (const s of [1, -1]) {
        const at = (y: number, z: number): V3 => [x + e * 0.012, y, z], [lo, hi] = [3.72, 4.04], mid = s * 0.62;
        b.into = 'both';
        b.glass([at(lo, s * 0.1), at(lo, s * 1.14), at(hi, s * 1.08), at(hi, s * 0.1)], (p) => [p[2], p[1]], { u: mid, v: (lo + hi) / 2, hw: 0.52, hh: (hi - lo) / 2, cab: true }, dark, [e, 0, 0]);
        b.into = 'near';
        b.beam([x + e * 0.03, lo + 0.02, s * 0.35], [x + e * 0.03, hi - 0.05, s * 0.7], 0.012, DARK);
    }

    // what is painted on the long hood: the name beside the cab, read from left to right on either side, and the red band round its end
    b.into = 'both';
    for (const s of [1, -1] as const) {
        const on = (u: number, y: number): V3 => [s * u, y, s * (widthAt(HOOD, y) + 0.018)], out: V3 = [0, 0, s], from = s > 0 ? -5 : 0.4;
        write(b, 'green', from, 2.5, 0.177, 0.145, ink, out, on);
        write(b, 'cargo', from + 0.86, 1.77, 0.177, 0.145, white, out, on);
        onSide(b, HOOD, s, REAR, REAR + 1.3, 2.88, 3.08, 0.01, band);
        b.quad([REAR - 0.01, 2.88, s * 0.42], [REAR - 0.01, 2.88, s * 1.33], [REAR - 0.01, 3.08, s * 1.33], [REAR - 0.01, 3.08, s * 0.42], band, [-1, 0, 0]);
    }

    b.into = 'near';
    for (const s of [1, -1] as const) {
        // the engine's doors, and the louvres in some of them
        for (let x = REAR + 0.7; x < CAB0 - 0.3; x += 0.72) onSide(b, HOOD, s, x - 0.012, x + 0.012, 1.56, 3.3, 0.006, iron);
        for (let x = CAB1 + 0.72; x < FRONT - 0.3; x += 0.72) onSide(b, HOOD, s, x - 0.012, x + 0.012, 1.56, 3.3, 0.006, iron);
        for (const [x0, x1] of [[3.5, 4.1], [4.22, 4.82]] as const) onSide(b, HOOD, s, x0, x1, 1.7, 2.95, 0.014, louvre);
        onSide(b, HOOD, s, REAR + 0.1, REAR + 0.95, 1.7, 2.7, 0.014, grille);
        // the cab's door, its handles, and the rail along the gangway
        for (const x of [2.12, 2.62]) onSide(b, CAB, s, x - 0.01, x + 0.01, 1.5, 3.04, 0.006, iron);
        b.beam([2.72, 1.6, s * 1.5], [2.72, 2.7, s * 1.5], 0.018, yellow);
        for (const [x0, x1] of [[CAB1 + 0.1, FRONT - 0.5], [REAR + 0.5, CAB0 - 0.6]] as const) {
            b.beam([x0, 2.45, s * 1.47], [x1, 2.45, s * 1.47], 0.018, yellow);
            for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 3) b.beam([x, DECK, s * 1.47], [x, 2.45, s * 1.47], 0.018, yellow);
        }
    }
    // on the hoods: the fan over the radiator, the exhaust
    b.box(REAR + 0.4, REAR + 2.2, 3.64, 3.74, -0.75, 0.75, iron, 'b');
    b.into = 'both';
    b.box(-1.5, -0.7, 3.62, 3.86, -0.3, 0.3, iron, 'b');
    return { geo: b.geometry(), len: LEN, front: PIVOT, rear: -PIVOT, cab: true, doors: [], width: 1.5, box: { x0: -LEN / 2, x1: LEN / 2, y0: 0.2, y1: 4.2 } };
}
