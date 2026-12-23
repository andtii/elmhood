// The insides of an Öresundståg, drawn: black seat backs with a bent steel handle, grey-green cloth and a
// dark pillow, a broad warm light down the middle of a dark ceiling, racks with thin rails, pale walls,
// and on the wall by the cab Kalmar castle behind its wooden bridge. Photos and guesses: refs.md.
import { CarBuilder, type Surface, type V3 } from '../cars/build.ts';
import { ROW, uvOf } from '../cars/atlas.ts';
import { END, LEAF_WINDOW, MID, SECTION } from '../cars/oresund.ts';
import { ATLAS, DOTS, LAMP, RINGS, SIGN, WOOD } from './textures.ts';
import { across, boxAt, cushion, gangway, room, seatFrame, shell, spans, type Shell } from './draw.ts';
import { shadeInside } from './shade.ts';
import { endInside, midInside } from './oresund.ts';
import type { Inside, Seat } from './plan.ts';

const cloth = room('#8a8d80', RINGS), pillow = room('#3a3a3c'), black = room('#3c3e43'), shellSide = room('#4d4f54'), steel = room('#c3c6c8'), grey = room('#8f9296'), dark = room('#2b2c2f'), placard = room('#e0602c'), paper = room('#f1ece2');
const pale = room('#dfddd5'), cream = room('#d9c6a2'), holes = room('#8a8177', DOTS), ceiling = room('#6b655f'), lamp = room('#ffe9c0', LAMP), post = room('#77726e'), folds = room('#3a3c42'), tableTop = room('#dfc093', WOOD), tableEdge = room('#b98f5c');
const sky = room('#a8cbe2'), low = room('#cfe0e4'), stone = room('#d9966f'), shade = room('#b8744f'), copper = room('#6fa39a'), wallStone = room('#c9b9a0'), pier = room('#8d7a66'), plank = room('#6f5f50'), grass = room('#8da06a');

const kit = (plan: Inside): Shell => {
    const door = (x: number) => plan.doors.some((d) => Math.abs(x - d.x) < d.w / 2 + 0.06);
    const beside = plan.wins.flatMap((w) => [w.x - w.w / 2 - 0.06, w.x + w.w / 2 + 0.06]);
    return {
        plan, skin: SECTION, leaf: LEAF_WINDOW,
        wall: (x, y) => door(x) ? post : y > 1.86 && y < 2.88 && !plan.wins.some((w) => Math.abs(x - w.x) < w.w / 2 + 0.06) && !plan.doors.some((d) => Math.abs(x - d.x) < 1.6) ? cream : pale,
        rows: [1.86, 2.88], cuts: [...beside, ...plan.doors.flatMap((d) => [d.x - d.w / 2 - 0.06, d.x + d.w / 2 + 0.06, d.x - 1.6, d.x + 1.6])],
        floor: room('#8d9397'), mat: room('#5b5e61'), riser: dark, podium: grey, edge: room('#d8c23a'),
        reveal: pale, jamb: post, door: post,
        top: [{ at: [plan.half, 3.12], s: holes }, { at: [1.2, 3.42], s: ceiling }, { at: [0.46, 3.55], s: lamp }],
    };
};

function seat(b: CarBuilder, s: Seat, n: number) {
    const at = seatFrame(s), inner = Math.sign(at(0, 0, 1)[2] - s.z) * Math.sign(s.z) < 0 ? 1 : -1, aisle = Math.abs(s.z) < 0.9;
    if (s.folds) {
        // black, folded up against its back, on a rail along the wall
        boxAt(b, at, -0.36, -0.31, 0.3, 0.37, -0.275, 0.275, steel, 'b');
        for (const w of [-0.13, 0.13]) boxAt(b, at, -0.35, -0.2, 0.26, 0.42, w - 0.015, w + 0.015, steel);
        cushion(b, at, [{ f: [-0.28, 0.42], b: [-0.35, 0.4], w: 0.19, s: black }, { f: [-0.28, 0.8], b: [-0.35, 0.8], w: 0.2 }, { f: [-0.3, 0.9], b: [-0.35, 0.89], w: 0.14 }], { back: black, side: black });
        cushion(b, at, [{ f: [-0.18, 0.36], b: [-0.26, 0.36], w: 0.18, s: shellSide }, { f: [-0.15, 0.6], b: [-0.23, 0.62], w: 0.19 }, { f: [-0.17, 0.76], b: [-0.24, 0.76], w: 0.15 }], { back: black, side: black, ends: 'both' });
        return;
    }
    cushion(b, at, [
        { f: [-0.16, 0.42], b: [-0.3, 0.3], w: 0.22, s: cloth }, { f: [-0.205, 0.7], b: [-0.33, 0.68], w: 0.225 }, { f: [-0.235, 0.92], b: [-0.35, 0.92], w: 0.222 },
        { f: [-0.19, 0.94], b: [-0.35, 0.93], w: 0.205, s: pillow }, { f: [-0.2, 1.06], b: [-0.355, 1.08], w: 0.2 }, { f: [-0.27, 1.13], b: [-0.35, 1.13], w: 0.165 },
    ], { back: black, side: shellSide });
    cushion(b, at, [{ f: [-0.2, 0.44], b: [-0.2, 0.28], w: 0.21, s: cloth }, { f: [0.1, 0.43], b: [0.08, 0.28], w: 0.215 }, { f: [0.23, 0.44], b: [0.2, 0.33], w: 0.2 }, { f: [0.27, 0.4], b: [0.25, 0.36], w: 0.17 }], { back: dark, side: shellSide });
    // the folded table's edge, and on some backs the orange card
    if (n % 5 === 1) { const q = (w: number, y: number, f = -0.357) => at(f, y, w), out = at(-1, 0, 0), to: V3 = [out[0] - s.x, 0, out[2] - s.z]; b.quad(q(-0.17, 0.76), q(0.17, 0.76), q(0.17, 0.92), q(-0.17, 0.92), placard, to); for (const w of [-0.06, 0.04, 0.135]) b.quad(q(w - 0.035, 0.79, -0.36), q(w + 0.035, 0.79, -0.36), q(w + 0.035, 0.88, -0.36), q(w - 0.035, 0.88, -0.36), paper, to); }
    if (!aisle) return;
    // the bent handle on the corner by the aisle, the shell beside the seat, the leg
    const h: V3[] = [at(-0.32, 1.06, inner * 0.2), at(-0.32, 1.19, inner * 0.17), at(-0.32, 1.2, inner * 0.06), at(-0.32, 1.1, 0)];
    for (let i = 0; i < 3; i++) b.beam(h[i]!, h[i + 1]!, 0.013, steel);
    boxAt(b, at, -0.24, 0.12, 0.4, 0.62, inner * 0.222, inner * 0.245, shellSide, 'b');
    boxAt(b, at, -0.2, 0.06, 0, 0.3, inner * 0.14, -inner * 0.62, dark, 'tb');
}

/** Over the aisle at x: the next stop in amber, facing `dir`. */
function display(b: CarBuilder, x: number, y: number, dir: 1 | -1) {
    const w = 0.36, h = 0.09, l = -dir * w;
    b.box(Math.min(x, x + dir * 0.05), Math.max(x, x + dir * 0.05), y - 0.025, y + h + 0.025, -w - 0.06, w + 0.06, dark, dir > 0 ? 'r' : 'f');
    b.sheet([[x + dir * 0.053, y, -l], [x + dir * 0.053, y, l], [x + dir * 0.053, y + h, l], [x + dir * 0.053, y + h, -l]], [ROW.sign[0], 0, ROW.sign[1], 1], room('#ffa01e', SIGN), [dir, 0, 0]);
}

/** Kalmar castle over the whole wall by the cab, as one sees it from the bridge that leads to it. */
function castle(b: CarBuilder, k: Shell, x: number) {
    const half = k.plan.half, y0 = 1.18;
    across(b, k, x, x, -half, half, 2.3, sky, { faces: 'rear' });
    let up = 0.003;
    const on = (pts: [number, number][], s: Surface) => { const q = x - (up += 0.0006); for (let i = 1; i + 1 < pts.length; i++) b.tri([q, pts[0]![1], pts[0]![0]], [q, pts[i]![1], pts[i]![0]], [q, pts[i + 1]![1], pts[i + 1]![0]], s, [-1, 0, 0]); };
    const rect = (z: number, w: number, a: number, c: number, s: Surface) => on([[z - w, a], [z + w, a], [z + w, c], [z - w, c]], s);
    const b0 = x - 0.001;
    b.quad([b0, y0, -half], [b0, y0, half], [b0, 2.3, half], [b0, 2.3, -half], low, [-1, 0, 0]);
    rect(0, half, 2.12, 2.3, grass);
    rect(0, 1.12, 2.3, 2.52, stone); rect(0, 1.12, 2.28, 2.36, wallStone);
    on([[-1.12, 2.52], [1.12, 2.52], [1.05, 2.58], [-1.05, 2.58]], shade);
    // the round towers at the corners, the tall one in the middle: walls, a cap of green copper, a spire
    for (const [z, w, top] of [[-0.98, 0.14, 2.66], [0.98, 0.14, 2.66], [0, 0.17, 2.86], [-0.5, 0.08, 2.62], [0.52, 0.08, 2.62]] as const) {
        rect(z, w, 2.3, top, stone); on([[z + w * 0.35, 2.3], [z + w, 2.3], [z + w, top], [z + w * 0.35, top]], shade);
        on([[z - w * 1.1, top], [z + w * 1.1, top], [z + w * 0.8, top + w * 0.8], [z + w * 0.3, top + w * 1.15], [z - w * 0.3, top + w * 1.15], [z - w * 0.8, top + w * 0.8]], copper);
        rect(z, w * 0.28, top + w * 1.1, top + w * 1.6, stone); on([[z - w * 0.36, top + w * 1.6], [z + w * 0.36, top + w * 1.6], [z, top + w * 2.9]], copper);
    }
    for (const z of [-0.85, -0.68, -0.32, -0.22, 0.22, 0.32, 0.68, 0.85]) rect(z, 0.018, 2.4, 2.46, plank);
    for (const y of [2.46, 2.66]) rect(-0.03, 0.028, y, y + 0.09, plank);
    // the bridge, wide here and narrow by the gate, its rails
    on([[-0.62, y0], [0.62, y0], [0.1, 2.34], [-0.1, 2.34]], pier);
    for (const t of [0.08, 0.2, 0.34, 0.47, 0.58, 0.68, 0.76, 0.83, 0.89]) { const y = y0 + 1.16 * t, w = 0.62 - 0.52 * t; on([[-w, y], [w, y], [w, y + 0.012], [-w, y + 0.012]], plank); }
    for (const s of [1, -1]) on([[s * 0.66, y0 + 0.5], [s * 0.7, y0 + 0.5], [s * 0.12, 2.42], [s * 0.1, 2.42]], plank);
}

function build(plan: Inside, len: number) {
    const b = new CarBuilder(), k = kit(plan), half = plan.half, FLOOR = plan.doors[0]!.sill, UP = Math.max(...plan.floors.map((f) => f.y));
    b.into = 'near';
    shell(b, k);
    plan.seats.forEach((s, i) => seat(b, s, i));
    for (const c of plan.boxes) {
        const s = Math.sign(c.z0 + c.z1), x = (c.x0 + c.x1) / 2, wall = s * half, inn = s > 0 ? c.z0 : c.z1;
        if (c.what === 'table') {
            // (round at the aisle)
            const r = (c.x1 - c.x0) / 2, ring: [number, number][] = [[c.x0, wall]];
            for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; ring.push([x - r * Math.cos(a), inn + s * r * 0.7 * (1 - Math.sin(a))]); }
            ring.push([c.x1, wall]);
            for (let i = 1; i + 1 < ring.length; i++) for (const [y, t, o] of [[c.y1, tableTop, 1], [c.y0, tableEdge, -1]] as const) b.tri([ring[0]![0], y, ring[0]![1]], [ring[i]![0], y, ring[i]![1]], [ring[i + 1]![0], y, ring[i + 1]![1]], t, [0, o, 0]);
            for (let i = 0; i + 1 < ring.length; i++) { const [a, z] = ring[i]!, [u, v] = ring[i + 1]!; b.quad([a, c.y0, z], [u, c.y0, v], [u, c.y1, v], [a, c.y1, z], tableEdge, [(a + u) / 2 - x, 0, (z + v) / 2 - s * 1.1]); }
            b.beam([x, UP, s * 0.95], [x, c.y0, s * 0.95], 0.03, steel);
        } else if (c.what === 'rack') {
            // bent tubes over one another, for bags and bicycles
            for (const e of [c.x0 + 0.03, c.x1 - 0.03]) { b.beam([e, FLOOR, inn], [e, c.y1, inn], 0.02, steel); b.beam([e, FLOOR + 0.02, wall], [e, c.y1, wall], 0.02, steel); }
            for (const y of [FLOOR + 0.35, FLOOR + 0.95, c.y1]) {
                for (const z of [inn, inn + s * 0.17, inn + s * 0.34, inn + s * 0.5]) b.beam([c.x0, y, z], [c.x1, y, z], z === inn ? 0.02 : 0.011, steel);
                for (const e of [c.x0 + 0.03, c.x1 - 0.03]) b.beam([e, y, inn], [e, y, wall], 0.016, steel);
            }
        } else {
            // the wall at the top of the steps: pale to the saloon, a dark post with a rail beside the aisle
            across(b, k, c.x0, c.x1, c.z0, c.z1, FLOOR, pale, { rim: steel });
            const door = plan.doors.reduce((m, d) => Math.abs(d.x - x) < Math.abs(m - x) ? d.x : m, 99), to = door > x ? 1 : -1, q = x + to * 0.034, z1 = inn + s * 0.34;
            b.quad([q, FLOOR, inn], [q, FLOOR, z1], [q, 3.1, z1], [q, 3.1, inn], post, [to, 0, 0]);
            b.quad([q + to * 0.003, 2.2, inn + s * 0.1], [q + to * 0.003, 2.2, inn + s * 0.24], [q + to * 0.003, 2.42, inn + s * 0.24], [q + to * 0.003, 2.42, inn + s * 0.1], s > 0 ? room('#c8372c') : paper, [to, 0, 0]);
            b.beam([q + to * 0.05, 1.5, inn + s * 0.04], [q + to * 0.05, 2.7, inn + s * 0.04], 0.015, steel);
            if (s > 0) {
                // over the aisle: the next stop for who comes in, and in the saloon
                across(b, k, x - 0.03, x + 0.03, -inn, inn, 3.2, post, {});
                b.box(x - 0.03, x + 0.03, 3.18, 3.2, -inn, inn, steel, '');
                for (const e of [1, -1] as const) display(b, x + e * 0.03, 3.3, e);
            }
        }
    }
    // the racks: a pale shelf on the wall, two thin rails along its edge
    for (const s of [1, -1] as const) for (const [x0, x1] of spans(plan, s)) {
        if (plan.floors.some((f) => f.y < UP && f.x0 < (x0 + x1) / 2 && f.x1 > (x0 + x1) / 2)) continue;
        const z = s * half, e = s * (half - 0.36), y = 3.1, n = Math.max(1, Math.round((x1 - x0) / 1.7));
        b.box(x0, x1, y, y + 0.02, Math.min(z, e), Math.max(z, e), pale, s > 0 ? 'R' : 'L');
        b.beam([x0, y + 0.03, e], [x1, y + 0.03, e], 0.014, steel); b.beam([x0, y + 0.09, e], [x1, y + 0.09, e], 0.009, steel);
        for (let i = 0; i <= n; i++) { const x = x0 + 0.05 + (x1 - x0 - 0.1) * i / n; b.beam([x, y, e], [x, y + 0.09, e], 0.01, steel); }
    }
    // the lamp's seam along the ceiling, and the pieces it is made of
    b.quad([plan.x0, 3.546, -0.012], [plan.x1, 3.546, -0.012], [plan.x1, 3.546, 0.012], [plan.x0, 3.546, 0.012], cream, [0, -1, 0]);
    for (let x = plan.x0 + 1.6; x < plan.x1 - 0.4; x += 1.68) b.quad([x - 0.008, 3.546, -0.46], [x + 0.008, 3.546, -0.46], [x + 0.008, 3.546, 0.46], [x - 0.008, 3.546, 0.46], cream, [0, -1, 0]);
    if (plan.ends.front) {
        // over the folding seats: who they are for
        const uv = uvOf('pictograms');
        for (const e of [1, -1]) { const x = e * (5.45 - 1.75), l = -e * 0.36; across(b, k, x - 0.02, x + 0.02, -half, half, 3.16, post, {}); const q = x - e * 0.024; b.sheet([[q, 3.22, -l], [q, 3.22, l], [q, 3.42, l], [q, 3.42, -l]].map((p) => [p[0], p[1], -p[2]!] as V3) as [V3, V3, V3, V3], uv, room('#f1ece2', ATLAS), [-e, 0, 0]); }
    }
    for (const [x, dir, open] of [[plan.x0, -1, plan.ends.rear], [plan.x1, 1, plan.ends.front]] as const) {
        if (open) gangway(b, k, x, dir * len / 2, 3.14, pale, folds);
        else castle(b, k, x);
    }
    return shadeInside(b.geometry(), plan);
}

export const oresundRoom = { end: () => build(endInside, END), mid: () => build(midInside, MID) };
