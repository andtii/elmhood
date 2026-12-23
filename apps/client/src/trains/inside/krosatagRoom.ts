// A Krösatåg's inside, drawn: red seats with dark grey headrests and yellow handles, tables of light
// wood, racks with red underneath, cork between the windows, posters with an apple. Photos and
// guesses: cars/refs.md.
import { CarBuilder, type V3 } from '../cars/build.ts';
import { ROW, uvOf } from '../cars/atlas.ts';
import { LEAF_WINDOW, LEN, SECTION } from '../cars/krosatag.ts';
import { ATLAS, LAMP, SEAMS, SIGN, SLANTS, WOOD } from './textures.ts';
import { across, boxAt, cushion, gangway, room, seatFrame, shell, spans, type Shell } from './draw.ts';
import { shadeInside } from './shade.ts';
import { krosatagInside as plan } from './krosatag.ts';

const cloth = room('#c23a2b', SEAMS), red = room('#a92f26'), leather = room('#4b4c50'), tray = room('#a39a92'), steel = room('#b9babb'), dark = room('#2b2a2d'), yellow = room('#f2c518');
const wood = room('#e3bd8d', WOOD), woodEdge = room('#c99a63'), cork = room('#cfae84'), maroon = room('#5f3d3a'), white = room('#dcd8cf'), grey = room('#9a948c'), alu = room('#c4c5c4'), glass = room('#15161a');
const entrance = room('#e8b820'), lamp = room('#fff3dc', LAMP), ceiling = room('#57514d'), slants = room('#c9c4bb', SLANTS), folds = room('#2c2d31'), poster = room('#c03427'), paper = room('#e6e2dc'), apple = room('#7f9b3a'), line = room('#f0ece6');

const FLOOR = plan.floors[0]!.y, HALF = plan.half;
const atDoor = (x: number, by = 0.1) => plan.doors.some((d) => Math.abs(x - d.x) < d.w / 2 + by);
const k: Shell = {
    plan, skin: SECTION, leaf: LEAF_WINDOW,
    wall: (x, y) => atDoor(x) ? entrance : y < 1.95 ? maroon : y < 3.02 ? (plan.wins.some((w) => Math.abs(x - w.x) < w.w / 2 + 0.07) ? alu : cork) : white,
    rows: [1.95, 3.02], cuts: [...plan.wins.flatMap((w) => [w.x - w.w / 2 - 0.07, w.x + w.w / 2 + 0.07]), ...plan.doors.flatMap((d) => [d.x - d.w / 2 - 0.1, d.x + d.w / 2 + 0.1])],
    floor: room('#8b8d8e'), mat: room('#6d6f70'), riser: dark, podium: grey, edge: yellow,
    reveal: alu, jamb: entrance, door: entrance,
    top: [{ at: [HALF, 3.12], s: lamp }, { at: [1.27, 3.4], s: white }, { at: [1.02, 3.5], s: ceiling }],
};

/** What hangs on a wall across the car, facing `dir`: a frame with the apple, or with the line's map. */
function picture(b: CarBuilder, x: number, dir: 1 | -1, z: number, map: boolean) {
    const w = 0.25, y0 = 2.12, y1 = 2.82, on = (up: number) => x + dir * up, l = -dir * w;   // (its left as seen from in front)
    const plate = (up: number, by: number, s: typeof poster) => b.quad([on(up), y0 - by, z - w - by], [on(up), y0 - by, z + w + by], [on(up), y1 + by, z + w + by], [on(up), y1 + by, z - w - by], s, [dir, 0, 0]);
    plate(0.008, 0.03, alu); plate(0.012, 0, map ? paper : poster);
    const out: V3 = [dir, 0, 0], uv = uvOf('krosatagen'), h = 0.03;
    b.sheet([[on(0.016), y0 + 0.05, z - l * 0.7], [on(0.016), y0 + 0.05, z + l * 0.7], [on(0.016), y0 + 0.05 + h, z + l * 0.7], [on(0.016), y0 + 0.05 + h, z - l * 0.7]], uv, room(map ? '#6b5f58' : '#f0ece6', ATLAS), out);
    if (map) { for (const [a, c, e, f] of [[-0.14, 2.35, -0.1, 2.5], [-0.1, 2.5, 0.1, 2.52], [0.1, 2.52, 0.05, 2.7]] as const) b.quad([on(0.016), c, z + a], [on(0.016), c + 0.012, z + a], [on(0.016), f + 0.012, z + e], [on(0.016), f, z + e], red, out); return; }
    // the apple: round, dented where its stalk is and a little below
    const n = 16, edge = (j: number, q: number, up: number): V3 => {
        const a = (j / n) * Math.PI * 2 + Math.PI / 2, top = Math.min(j % n, n - (j % n)), r = q * (top === 0 ? 0.72 : top === 1 ? 0.94 : top === n / 2 ? 0.9 : 1);
        return [on(up), 2.51 + Math.sin(a) * r, z + Math.cos(a) * r * 1.04];
    };
    const disc = (q: number, s: typeof poster, up: number) => { for (let i = 0; i < n; i++) b.tri([on(up), 2.49, z], edge(i, q, up), edge(i + 1, q, up), s, out); };
    disc(0.165, line, 0.014); disc(0.15, poster, 0.016); disc(0.125, apple, 0.018);
    b.quad([on(0.018), 2.62, z - 0.008], [on(0.018), 2.62, z + 0.008], [on(0.018), 2.71, z + 0.03], [on(0.018), 2.71, z + 0.014], line, out);
}

function seats(b: CarBuilder) {
    for (const s of plan.seats) {
        const at = seatFrame(s), inner = Math.sign(at(0, 0, 1)[2] - s.z) * Math.sign(s.z) < 0 ? 1 : -1, aisle = Math.abs(s.z) < 0.9;
        // (the headrest is thicker than the back under it and a little wider)
        cushion(b, at, [
            { f: [-0.17, 0.4], b: [-0.26, 0.3], w: 0.19, s: cloth }, { f: [-0.2, 0.62], b: [-0.31, 0.6], w: 0.205 }, { f: [-0.225, 0.9], b: [-0.335, 0.9], w: 0.222 },
            { f: [-0.205, 0.92], b: [-0.34, 0.92], w: 0.228, s: leather }, { f: [-0.21, 1.08], b: [-0.352, 1.08], w: 0.226 }, { f: [-0.228, 1.15], b: [-0.355, 1.145], w: 0.205 }, { f: [-0.275, 1.195], b: [-0.35, 1.18], w: 0.15 },
        ], { back: red, side: red });
        cushion(b, at, [{ f: [-0.2, 0.43], b: [-0.2, 0.33], w: 0.2, s: cloth }, { f: [0.04, 0.42], b: [0.04, 0.32], w: 0.215 }, { f: [0.2, 0.445], b: [0.18, 0.35], w: 0.205 }, { f: [0.255, 0.4], b: [0.235, 0.36], w: 0.18 }], { back: dark, side: red });
        // the folded table on its back, the armrests
        boxAt(b, at, -0.352, -0.325, 0.5, 0.82, -0.13, 0.13, tray, 'b');
        boxAt(b, at, -0.2, 0.12, 0.6, 0.63, inner * 0.215, inner * 0.245, steel, '');
        if (!aisle) continue;
        // the yellow handle at the corner by the aisle, the beam and the leg that carry the pair
        const y = [at(-0.3, 1.12, inner * 0.2), at(-0.3, 1.24, inner * 0.16), at(-0.3, 1.24, inner * 0.07), at(-0.3, 1.16, inner * 0.03)];
        for (let i = 0; i < 3; i++) b.beam(y[i]!, y[i + 1]!, 0.01, yellow);
        boxAt(b, at, -0.12, 0.0, 0.24, 0.33, inner * 0.2, -inner * 0.74, steel, 'b');
        boxAt(b, at, -0.11, -0.01, 0, 0.24, -inner * 0.2, -inner * 0.28, grey, 'tb');
    }
}

function tables(b: CarBuilder) {
    for (const t of plan.boxes) if (t.what === 'table') {
        const side = Math.sign(t.z0 + t.z1), wall = side * HALF, tip = side * 0.52, c = 0.1, inn = tip + side * c;
        // (its corners by the aisle cut round)
        const ring: [number, number][] = [[t.x0, wall], [t.x0, inn], [t.x0 + c * 0.3, tip + side * c * 0.3], [t.x0 + c, tip], [t.x1 - c, tip], [t.x1 - c * 0.3, tip + side * c * 0.3], [t.x1, inn], [t.x1, wall]];
        for (let i = 1; i + 1 < ring.length; i++) for (const [y, s, o] of [[t.y1, wood, 1], [t.y0, woodEdge, -1]] as const) b.sheet([[ring[0]![0], y, ring[0]![1]], [ring[i]![0], y, ring[i]![1]], [ring[i + 1]![0], y, ring[i + 1]![1]], [ring[i + 1]![0], y, ring[i + 1]![1]]], [0, 0, 1, 1], s, [0, o, 0]);
        for (let i = 0; i + 1 < ring.length; i++) { const [x, z] = ring[i]!, [u, v] = ring[i + 1]!; b.quad([x, t.y0, z], [u, t.y0, v], [u, t.y1, v], [x, t.y1, z], woodEdge, [(x + u) / 2 - (t.x0 + t.x1) / 2, 0, (z + v) / 2 - side * 1.1]); }
        b.beam([(t.x0 + t.x1) / 2, FLOOR, side * 0.86], [(t.x0 + t.x1) / 2, t.y0, side * 1.0], 0.022, steel);
    }
}

/** A sign over the aisle at x, facing `dir`: the next stop in yellow and green. */
function display(b: CarBuilder, x: number, dir: 1 | -1) {
    const w = 0.4, y0 = 3.26, h = 0.1, l = -dir * w;
    b.box(Math.min(x, x + dir * 0.05), Math.max(x, x + dir * 0.05), y0 - 0.02, y0 + h + 0.02, -w - 0.02, w + 0.02, glass, dir > 0 ? 'r' : 'f');
    b.sheet([[x + dir * 0.053, y0, -l], [x + dir * 0.053, y0, l], [x + dir * 0.053, y0 + h, l], [x + dir * 0.053, y0 + h, -l]], [ROW.sign[0], 0, ROW.sign[1], 1], room('#b6e02a', SIGN), [dir, 0, 0]);
}

export function krosatagRoom() {
    const b = new CarBuilder();
    b.into = 'near';
    shell(b, k);
    // walls across; those at the entrances have glass in them and a door that stands open (its edge shows), a dark lintel over it
    const walls = plan.boxes.filter((c) => c.what === 'wall');
    for (const c of walls) {
        const x = (c.x0 + c.x1) / 2, s = Math.sign(c.z0 + c.z1), inn = s > 0 ? c.z0 : c.z1;
        if (!plan.doors.some((d) => Math.abs(x - d.x) < 1.2)) { across(b, k, c.x0, c.x1, c.z0, c.z1, FLOOR, white, { rim: alu }); continue; }
        // one looks through it from the entrance: a low wall, a window in a bright frame, the wall over it
        const a = inn + s * 0.1, o = s * (HALF - 0.07), [z0, z1] = [Math.min(a, o), Math.max(a, o)], lo = 2.2, hi = 3.0;
        across(b, k, c.x0, c.x1, c.z0, c.z1, FLOOR, grey, { rim: alu, y1: lo });
        across(b, k, c.x0, c.x1, c.z0, c.z1, hi, grey, { rim: alu });
        for (const z of [inn, o]) across(b, k, c.x0, c.x1, Math.min(z, z + s * (z === inn ? 0.1 : 0.07)), Math.max(z, z + s * (z === inn ? 0.1 : 0.07)), lo, grey, { y1: hi, rim: alu });
        for (const f of [c.x0 - 0.004, c.x1 + 0.004]) {
            const out: V3 = [f < x ? -1 : 1, 0, 0], e = 0.025;
            for (const [p, q, r, t] of [[z0 - e, z1 + e, lo - e, lo], [z0 - e, z1 + e, hi, hi + e], [z0 - e, z0, lo, hi], [z1, z1 + e, lo, hi]] as const) b.quad([f, r, p], [f, r, q], [f, t, q], [f, t, p], alu, out);
            b.quad([f, hi, z0], [f, hi, z1], [f + (x - f) * 0.5, hi, z1], [f + (x - f) * 0.5, hi, z0], alu, [0, -1, 0]);
            if (s > 0) { const m = inn + 0.05, y = 2.62; b.quad([f, y, m - 0.04], [f, y, m + 0.04], [f, y + 0.1, m + 0.04], [f, y + 0.1, m - 0.04], poster, out); b.quad([f + out[0] * 0.002, y + 0.02, m - 0.012], [f + out[0] * 0.002, y + 0.02, m + 0.012], [f + out[0] * 0.002, y + 0.08, m + 0.012], [f + out[0] * 0.002, y + 0.08, m - 0.012], line, out); }
        }
    }
    for (const x of new Set(walls.map((c) => (c.x0 + c.x1) / 2))) {
        const g = Math.min(...walls.map((c) => Math.min(Math.abs(c.z0), Math.abs(c.z1)))), entry = plan.doors.some((d) => Math.abs(x - d.x) < 1.2);
        across(b, k, x - 0.03, x + 0.03, -g, g, entry ? 3.2 : 3.36, entry ? glass : grey);
        if (entry) {
            b.box(x - 0.035, x + 0.035, 3.16, 3.2, -g, g, alu, '');
            const away = plan.doors.reduce((m, d) => Math.abs(d.x - x) < Math.abs(m - x) ? d.x : m, 99) > x ? -1 : 1;
            display(b, x + away * 0.03, away);
            for (const z of [1, -1]) b.box(x + away * 0.05 - 0.015, x + away * 0.05 + 0.015, FLOOR, 3.16, Math.min(z * (g - 0.06), z * (g + 0.02)), Math.max(z * (g - 0.06), z * (g + 0.02)), alu, 'tb');
        } else for (const dir of [1, -1] as const) { picture(b, x + dir * 0.03, dir, dir * 0.95, false); picture(b, x + dir * 0.03, dir, -dir * 0.95, true); }
    }
    // the cab's wall with the driver's door, the way into the other car
    across(b, k, plan.x1, plan.x1, -HALF, HALF, FLOOR, grey, { faces: 'rear' });
    const x = plan.x1 - 0.012;
    b.quad([x, FLOOR, -0.36], [x, FLOOR, 0.36], [x, 3.1, 0.36], [x, 3.1, -0.36], room('#877f77'), [-1, 0, 0]);
    b.quad([x - 0.006, 2.3, -0.17], [x - 0.006, 2.3, 0.17], [x - 0.006, 2.9, 0.17], [x - 0.006, 2.9, -0.17], glass, [-1, 0, 0]);
    b.box(x - 0.05, x, 2.02, 2.05, 0.2, 0.31, steel, 'f');
    for (const z of [-0.39, 0.39]) b.box(x - 0.01, x + 0.01, FLOOR, 3.14, z - 0.02, z + 0.02, alu, 'ftb');
    picture(b, plan.x1, -1, 0.92, false);
    gangway(b, k, plan.x0, -LEN / 2, 3.1, grey, folds);
    display(b, plan.x0, 1);

    seats(b); tables(b);
    // the racks: white with a red line along the edge, red slants underneath, the light over them
    for (const side of [1, -1] as const) for (const [x0, x1] of spans(plan, side)) {
        const z = side * HALF, e = side * (HALF - 0.42), y = 3.08, out: V3 = [0, 0, -side];
        b.sheet([[x0, y - 0.005, z], [x1, y - 0.005, z], [x1, y + 0.02, e], [x0, y + 0.02, e]], [x0, 0, x1, 0.42], slants, [0, -1, 0]);
        b.quad([x0, y + 0.06, z], [x1, y + 0.06, z], [x1, y + 0.06, e], [x0, y + 0.06, e], white, [0, 1, 0]);
        b.quad([x0, y + 0.02, e], [x1, y + 0.02, e], [x1, y + 0.1, e], [x0, y + 0.1, e], white, out);
        b.quad([x0, y + 0.05, e - side * 0.004], [x1, y + 0.05, e - side * 0.004], [x1, y + 0.068, e - side * 0.004], [x0, y + 0.068, e - side * 0.004], red, out);
        b.quad([x0, y + 0.06, e + side * 0.01], [x1, y + 0.06, e + side * 0.01], [x1, y + 0.1, e], [x0, y + 0.1, e], white, [0, 0.2, side]);
    }
    // small lamps in the ceiling
    for (let q = plan.x0 + 0.8; q < plan.x1 - 0.3; q += 1.64) for (const z of [-0.5, 0.5]) b.quad([q - 0.05, 3.495, z - 0.05], [q + 0.05, 3.495, z - 0.05], [q + 0.05, 3.495, z + 0.05], [q - 0.05, 3.495, z + 0.05], lamp, [0, -1, 0]);
    return shadeInside(b.geometry(), plan);
}
