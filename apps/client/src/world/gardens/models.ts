// The things in the gardens: small models of plain coloured boxes and tubes, the front at +z, put
// together into one mesh per tile (gardens.ts). Cheap: 12 to 500 triangles each.
import { Color } from 'three';
import { Geo, hex, hsl, type V3 } from '../nature/geo.ts';
import { LEAVES } from '../nature/barrierGeo.ts';
import { Blades } from '../nature/blades.ts';
import { rng } from '../nature/rand.ts';
import { monthOf, sitsOut } from '../../sky/season.ts';
import { bedLook, type BedLook } from '../nature/lawnPlan.ts';
import type { Thing, ThingKind } from './plan.ts';

const WHITE = hex('#e9e7e0'), WOOD = hex('#94683f'), GREY = hex('#8d8f90'), DARK = hex('#2b2d2f'), EARTH = hex('#4b3626');
const STEEL = hex('#a9adb0'), GLASS = hex('#b9d3cf'), ROOF = hex('#3a3b3d'), LEAF = hex('#4d7a35');
const EDGE = hex('#857f74'), STALK = hex('#7d6242'), DRY = hex('#9a7f55'), LETTUCE = hex('#8fb552');
const PANE = hex('#27323a'), SKY = hex('#7f98a8');
const WALLS = ['#84291c', '#84291c', '#e6d296', '#f1eee4', '#8f9ba0'].map(hex);
const PLAY = ['#d0453a', '#e2b23a', '#3f7fb5', '#5f9a55', '#f1eee4'].map(hex);
const BLOOM = ['#d9487f', '#e8c43c', '#8a5bb8', '#e8793a', '#f3f0f4', '#c8324a'].map(hex);

const at = <T>(list: readonly T[], v: number) => list[Math.floor(v * list.length) % list.length];
const dim = (c: Color, k: number) => c.clone().multiplyScalar(k);

/** A pitched roof, ridge along x. */
function roof(g: Geo, x: number, z: number, y: number, h: number, c: Color) {
    for (const s of [1, -1]) {
        const n: V3 = [0, z, s * h];
        const p: V3[] = [[-x, y, s * z], [x, y, s * z], [x, y + h, 0], [-x, y + h, 0]];
        g.fan(s > 0 ? p : p.reverse(), n, c);
        const u: V3[] = [[-x, y - 0.03, s * z], [-x, y + h - 0.03, 0], [x, y + h - 0.03, 0], [x, y - 0.03, s * z]];
        g.fan(s > 0 ? u : u.reverse(), [0, -z, -s * h], dim(c, 0.6));
    }
}
function ring(g: Geo, r: number, y: number, n: number, c: Color, inner = 0) {
    const pts: V3[] = [];
    for (let i = 0; i < n; i++) { const a = (-i / n) * Math.PI * 2; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    if (!inner) return g.fan(pts, [0, 1, 0], c);
    for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n], k = inner / r;
        g.fan([p, q, [q[0] * k, y + 0.02, q[2] * k], [p[0] * k, y + 0.02, p[2] * k]], [0, 1, 0], c);
    }
}
/** A small wheel about (x, r, z), its axle along x. */
function wheel(g: Geo, x: number, z: number, r: number) {
    g.tube([x - 0.02, r, z], [x + 0.02, r, z], r, r, 8, DARK);
    for (const s of [1, -1]) g.fan(Array.from({ length: 8 }, (_, i): V3 => [x + s * 0.02, r + Math.cos(s * i * 0.785) * r, z + Math.sin(s * i * 0.785) * r]), [s, 0, 0], dim(DARK, 1.8));
}
/** A letterbox of folded sheet on (x, y, 0), `hw` its half width: a lid that slopes to the front and hangs over the slot, and a door with its lock. */
function letterbox(g: Geo, x: number, y: number, hw: number, c: Color) {
    const D = 0.13, FRONT = 0.27, BACK = 0.32, lid = dim(c, 0.88), door = dim(c, 1.12);
    // the box: its sides are cut to the lid's slope
    g.fan([[x - hw, y, D], [x + hw, y, D], [x + hw, y + FRONT, D], [x - hw, y + FRONT, D]], [0, 0, 1], c);
    g.fan([[x + hw, y, -D], [x - hw, y, -D], [x - hw, y + BACK, -D], [x + hw, y + BACK, -D]], [0, 0, -1], c);
    g.fan([[x + hw, y, D], [x + hw, y, -D], [x + hw, y + BACK, -D], [x + hw, y + FRONT, D]], [1, 0, 0], c);
    g.fan([[x - hw, y, -D], [x - hw, y, D], [x - hw, y + FRONT, D], [x - hw, y + BACK, -D]], [-1, 0, 0], c);
    g.fan([[x - hw, y, -D], [x + hw, y, -D], [x + hw, y, D], [x - hw, y, D]], [0, -1, 0], dim(c, 0.6));
    // the lid, a little wider, with a lip down over the slot
    const w = hw + 0.014, z0 = -D - 0.006, z1 = D + 0.028, up = (z: number) => y + FRONT + ((BACK - FRONT) * (D - z)) / (2 * D), T = 0.012, LIP = 0.034;
    g.fan([[x - w, up(z1) + T, z1], [x + w, up(z1) + T, z1], [x + w, up(z0) + T, z0], [x - w, up(z0) + T, z0]], [0, 2 * D, BACK - FRONT], lid);
    g.fan([[x - w, up(z1) - LIP, z1], [x + w, up(z1) - LIP, z1], [x + w, up(z1) + T, z1], [x - w, up(z1) + T, z1]], [0, 0, 1], lid);
    g.fan([[x + w, up(z0) - T, z0], [x - w, up(z0) - T, z0], [x - w, up(z0) + T, z0], [x + w, up(z0) + T, z0]], [0, 0, -1], lid);
    for (const s of [1, -1]) {
        const p: V3[] = [[x + s * w, up(z1) - LIP, z1], [x + s * w, up(z0) - T, z0], [x + s * w, up(z0) + T, z0], [x + s * w, up(z1) + T, z1]];
        g.fan(s > 0 ? p : p.reverse(), [s, 0, 0], lid);
    }
    g.fan([[x - w, up(z1) - LIP, z1 - 0.001], [x - w, up(z0) - T, z0], [x + w, up(z0) - T, z0], [x + w, up(z1) - LIP, z1 - 0.001]], [0, -1, 0], dim(c, 0.5));
    // the slot in the lip's shade, the door and its lock
    const flat = (x0: number, y0: number, x1: number, y1: number, z: number, k: Color) => g.fan([[x + x0, y + y0, z], [x + x1, y + y0, z], [x + x1, y + y1, z], [x + x0, y + y1, z]], [0, 0, 1], k);
    flat(-hw * 0.82, 0.215, hw * 0.82, 0.25, D + 0.002, DARK);
    g.box([x - hw * 0.86, y + 0.018, D], [x + hw * 0.86, y + 0.188, D + 0.006], door);
    flat(-hw * 0.86, 0.188, hw * 0.86, 0.194, D + 0.002, dim(c, 0.55));
    g.tube([x, y + 0.155, D + 0.006], [x, y + 0.155, D + 0.013], 0.012, 0.012, 8, STEEL);
    g.fan(Array.from({ length: 8 }, (_, i): V3 => [x + Math.cos((i * Math.PI) / 4) * 0.012, y + 0.155 + Math.sin((i * Math.PI) / 4) * 0.012, D + 0.013]), [0, 0, 1], STEEL);
}
/** `m` leaves round (x, y, z), each one triangle seen from both sides, about `h` high and `out` from the middle at its tip, `wide` at its foot. */
function tuft(g: Geo, r: () => number, [x, y, z]: V3, turn: number, m: number, h: number, out: number, wide: number, foot: Color, tip: Color) {
    for (let q = 0; q < m; q++) {
        const a = turn + (q / m) * 6.28 + r() * 0.5, cs = Math.cos(a), sn = Math.sin(a), n: V3 = [cs * 0.5, 1, sn * 0.5], at = g.count, long = 0.75 + r() * 0.5;
        for (const s of [-1, 1]) g.vert([x + cs * out * 0.2 - s * sn * wide, y, z + sn * out * 0.2 + s * cs * wide], n, 0, 0, foot);
        g.vert([x + cs * out * long, y + h * long, z + sn * out * long], n, 0, 0, tip);
        g.idx.push(at, at + 1, at + 2, at, at + 2, at + 1);
    }
}
/** What grows in a bed 1.3 m long: clumps of leaves in two rows, the taller behind, and what stands over them. */
function plants(g: Geo, r: () => number, look: BedLook, c: Color, c2: Color) {
    const heads = new Blades(r), FOOT = 0.05;
    /** A tulip's: three sides, widest low down, shut at its top. */
    const bud = (x: number, y: number, z: number, a: number, w: number, h: number, k: Color) => {
        const P = [0, 1, 2].map((q): V3 => [x + Math.cos(a - q * 2.094) * w, y + h * 0.4, z + Math.sin(a - q * 2.094) * w]);
        for (let q = 0; q < 3; q++) {
            const p = P[q]!, o = P[(q + 1) % 3]!, n: V3 = [p[0] + o[0] - 2 * x, w * 0.7, p[2] + o[2] - 2 * z];
            g.fan([p, o, [x, y + h, z]], n, k); g.fan([o, p, [x, y, z]], [n[0], 0, n[2]], dim(k, 0.8));
        }
    };
    for (let i = 0, n = look === 'earth' ? 5 : 9; i < n; i++) {
        const back = i % 2, x = -0.57 + (1.14 * (i + 0.5)) / n + (r() - 0.5) * 0.09, z = (back ? -0.1 : 0.06) + (r() - 0.5) * 0.05, size = (back ? 1.25 : 0.8) * (0.8 + r() * 0.4), turn = r() * 6.28;
        const green = LEAF.clone().offsetHSL((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.04), k = r() < 0.65 ? c : c2;
        const clump = (m: number, h: number, out: number, wide: number, foot: Color, tip: Color) => tuft(g, r, [x, FOOT, z], turn, m, h, out, wide, foot, tip);
        if (look === 'earth') clump(3, 0.05, 0.05, 0.012, STALK, STALK);
        else if (look === 'stalks') { clump(5, 0.21 * size, 0.09, 0.014, dim(STALK, 0.7), STALK); clump(4, 0.045, 0.14, 0.05, dim(STALK, 0.8), DRY); }
        else if (look === 'bulbs') { clump(3, 0.12 * size, 0.08, 0.026, dim(green, 0.6), green); for (let q = 0; q < 2; q++) {
            const u = x + (q - 0.5) * 0.1, w = z + (r() - 0.5) * 0.08, y = FOOT + 0.13 * size + r() * 0.05, at = g.count;
            for (const p of [[x - 0.008, FOOT, z], [x + 0.008, FOOT, z], [u, y + 0.01, w]] as V3[]) g.vert(p, [0, 1, 0.5], 0, 0, green);   // (its stem)
            g.idx.push(at, at + 1, at + 2, at, at + 2, at + 1);
            bud(u, y, w, r() * 6.28, 0.03, 0.065, k);
        } }
        else {
            clump(6, 0.15 * size, 0.15, 0.075, dim(green, 0.5), green);
            if (look === 'flowers') for (let q = 0; q < 4; q++) { const a = turn + q * 1.57, d = 0.05 + r() * 0.05; heads.head(x + Math.cos(a) * d * 1.2, FOOT + (0.14 + 0.09 * r()) * size, z + Math.sin(a) * d, r() * 6.28, 5, 0.03 + r() * 0.014, 0, dim(k, 0.8 + r() * 0.3)); }
        }
    }
    g.append(heads.g);
}
type Leaves = { leaves: Geo; far: Geo };
/** How much larger a ball of 20 and one of 80 faces is made to hold as much as the next finer one. */
const FULLER = [1.13, 1.035];
/** A crown of leaves about `c`, down into the ground. Its picture of leaves is as large as a hedge's though the model is drawn `s` times
 *  as large: whole pictures round it, begun some way or other, and along the leaves from its top, so nothing is mirrored or drawn out. */
function crown({ leaves, far }: Leaves, s: number, c: V3, r: V3, detail: number, noise: number, rnd: () => number, colOf: (ny: number) => Color) {
    const n = leaves.count, t0 = leaves.idx.length;
    leaves.blob(c, r, detail, noise, rnd, colOf);
    const end = leaves.count, from = rnd();
    inLeaves(leaves, n, t0, s, c, r, from);
    // the same from far off, of fewer faces: its corners out where the leaves nearest them are, and as much farther as makes up for what flat faces cut off
    const m = far.count, t1 = far.idx.length;
    far.blob(c, r, detail - 1, 0, () => 0.5, colOf);
    for (let i = m; i < far.count; i++) {
        const d = [0, 1, 2].map((k) => (far.pos[i * 3 + k]! - c[k]!) / r[k]!);
        let best = -Infinity, out = 1;
        for (let j = n; j < end; j++) {
            const q = [0, 1, 2].map((k) => (leaves.pos[j * 3 + k]! - c[k]!) / r[k]!), l = Math.hypot(...q), near = (q[0]! * d[0]! + q[1]! * d[1]! + q[2]! * d[2]!) / l;
            if (near > best) { best = near; out = l; }
        }
        for (let k = 0; k < 3; k++) far.pos[i * 3 + k] = c[k]! + d[k]! * out * r[k]! * FULLER[detail - 1]!;
    }
    inLeaves(far, m, t1, s, c, r, from);
}
/** Lays the picture of leaves on a crown: the corners from `n` and the triangles from index `t0` on. */
function inLeaves(leaves: Geo, n: number, t0: number, s: number, c: V3, r: V3, from: number) {
    const round = Math.max(1, Math.round(6.283 * r[0] * s / LEAVES));
    for (let i = n; i < leaves.count; i++) {
        const x = leaves.pos[i * 3]! - c[0], y = leaves.pos[i * 3 + 1]! - c[1], z = leaves.pos[i * 3 + 2]! - c[2], out = Math.hypot(x, z);
        leaves.uv[i * 2] = from + (Math.atan2(x, z) / 6.283 + 0.5) * round;
        leaves.uv[i * 2 + 1] = (y > 0 ? y - out : y + out - 2 * r[0]) * s / LEAVES;
    }
    // where the way round ends: the triangles over it have those of their corners that lie past it once more, a round further on
    const again = new Map<number, number>();
    for (let t = t0; t < leaves.idx.length; t += 3) {
        const far = Math.max(...[0, 1, 2].map((k) => leaves.uv[leaves.idx[t + k]! * 2]!));
        for (let k = t; k < t + 3; k++) {
            const i = leaves.idx[k]!;
            if (far - leaves.uv[i * 2]! < round / 2) continue;
            if (!again.has(i)) {
                again.set(i, leaves.count);
                leaves.uv.push(leaves.uv[i * 2]! + round, leaves.uv[i * 2 + 1]!);
                for (const list of [leaves.pos, leaves.nor, leaves.col]) list.push(...list.slice(i * 3, i * 3 + 3));
            }
            leaves.idx[k] = again.get(i)!;
        }
    }
}
/** The walls of a small wooden house of standing boards, each its own tone: `x`, `z` its half sides, from y0 to y1 and `h` more under its ridge (along x). */
function boarded(g: Geo, r: () => number, x: number, z: number, y0: number, y1: number, h: number, c: Color, [long, wide]: [number, number]) {
    const tone = () => dim(c, 0.86 + r() * 0.22), top = (w: number) => y1 + h * (1 - Math.abs(w) / z);
    for (const s of [1, -1]) {
        for (let i = 0; i < long; i++) { const a = s * x * ((2 * i) / long - 1), b = s * x * ((2 * i + 2) / long - 1); g.fan([[a, y0, s * z], [b, y0, s * z], [b, y1, s * z], [a, y1, s * z]], [0, 0, s], tone()); }
        for (let i = 0; i < wide; i++) { const a = -s * z * ((2 * i) / wide - 1), b = -s * z * ((2 * i + 2) / wide - 1); g.fan([[s * x, y0, a], [s * x, y0, b], [s * x, top(b), b], [s * x, top(a), a]], [s, 0, 0], tone()); }
    }
}
/** The boards along a roof's ends (`roof`'s own measures), `w` wide. */
function verges(g: Geo, x: number, z: number, y: number, h: number, w: number, c: Color) {
    for (const e of [1, -1]) for (const s of [1, -1]) {
        const X = e * (x + 0.004), p: V3[] = [[X, y - w, s * z], [X, y + h - w, 0], [X, y + h + 0.01, 0], [X, y + 0.01, s * z]];
        g.fan(e * s > 0 ? p : p.reverse(), [e, 0, 0], c);
    }
}
/** A window in a wall that faces +z at `z`: its frame, a pane lighter at its top, and a cross. */
function pane(g: Geo, x0: number, y0: number, x1: number, y1: number, z: number, frame: Color) {
    const F = 0.045, up: V3 = [0, 0, 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    g.box([x0 - F, y0 - F, z], [x1 + F, y1 + F, z + 0.03], frame);
    const k = g.count;
    for (const [x, y, c] of [[x0, y0, PANE], [x1, y0, PANE], [x1, y1, SKY], [x0, y1, SKY]] as const) g.vert([x, y, z + 0.034], up, 0, 0, c);
    g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    for (const [a, b, c, d] of [[mx - 0.012, y0, mx + 0.012, y1], [x0, my - 0.012, x1, my + 0.012]] as const) g.fan([[a, b, z + 0.04], [c, b, z + 0.04], [c, d, z + 0.04], [a, d, z + 0.04]], up, frame);
}
/** A door of boards in a wall that faces +z at `z`, with its frame, two ledges and a handle. */
function boardDoor(g: Geo, r: () => number, x0: number, x1: number, y0: number, y1: number, z: number, n: number, c: Color, frame: Color) {
    const F = 0.07, w = (x1 - x0) / n;
    g.box([x0 - F, y0, z], [x1 + F, y1 + F, z + 0.025], frame);
    for (let i = 0; i < n; i++) g.fan([[x0 + i * w, y0, z + 0.03], [x0 + (i + 1) * w, y0, z + 0.03], [x0 + (i + 1) * w, y1, z + 0.03], [x0 + i * w, y1, z + 0.03]], [0, 0, 1], dim(c, 0.84 + r() * 0.24));
    for (const k of [0.16, 0.8]) { const y = y0 + (y1 - y0) * k, h = (y1 - y0) * 0.035; g.box([x0 + 0.03, y - h, z + 0.03], [x1 - 0.03, y + h, z + 0.05], dim(c, 0.8)); }
    const y = y0 + (y1 - y0) * 0.5;
    g.box([x1 - 0.09, y - 0.05, z + 0.03], [x1 - 0.06, y + 0.05, z + 0.07], DARK);
}
const BUILD: Record<Exclude<ThingKind, 'tree' | 'car' | 'bush'>, (g: Geo, v: number, s: number, crowns: Leaves, bed: BedLook, /** the months one sits out */ out: boolean) => void> = {
    shed(g, v) {
        const r = rng(v * 1e6), w = at(WALLS, v), x = 1.5, z = 1.1;
        g.box([-x + 0.03, -0.4, -z + 0.03], [x - 0.03, 0.12, z - 0.03], GREY);
        boarded(g, r, x, z, 0.1, 2, 0.75, w, [14, 10]);
        roof(g, x + 0.2, z + 0.2, 1.88, 0.9, ROOF);
        verges(g, x + 0.2, z + 0.2, 1.88, 0.9, 0.13, WHITE);
        for (const e of [-x, x - 0.1]) g.box([e, 0.1, z], [e + 0.1, 1.95, z + 0.03], WHITE);
        boardDoor(g, r, -0.55, 0.35, 0.14, 1.8, z, 6, dim(w, 0.82), WHITE);
        g.box([-0.6, -0.2, z], [0.4, 0.1, z + 0.36], dim(GREY, 0.9));
        pane(g, 0.75, 1, 1.2, 1.5, z, WHITE);
    },
    playhouse(g, v) {
        const r = rng(v * 1e6), w = at(WALLS, v), trim = v < 0.5 || v >= 0.7 ? WHITE : dim(WOOD, 1.2), F = 0.5;
        // (its walls stand about the middle, its porch before them)
        const house = new Geo();
        boarded(house, r, 0.8, 0.6, -0.1, 1.15, 0.6, w, [8, 6]);
        g.append(house, [0, 0, -0.1]);
        roof(g, 0.95, 0.85, 1.05, 0.8, at(PLAY, v * 7 % 1));
        verges(g, 0.95, 0.85, 1.05, 0.8, 0.09, trim);
        g.box([-0.8, -0.3, F], [0.8, 0.1, 1], WOOD);
        boardDoor(g, r, -0.2, 0.26, 0.1, 0.95, F, 4, at(PLAY, v * 3 % 1), trim);
        pane(g, -0.65, 0.5, -0.37, 0.8, F, trim); pane(g, 0.43, 0.5, 0.68, 0.8, F, trim);
        // the porch's rail, open before the door
        for (const e of [-1, 1]) {
            const a = e < 0 ? -0.8 : 0.36, b = a + 0.44;
            for (let i = 0; i < 4; i++) { const p = a + 0.02 + i * 0.133; g.box([p - 0.018, 0.1, 0.95], [p + 0.018, 0.46, 0.985], trim); }
            g.box([a - 0.02, 0.46, 0.94], [b + 0.02, 0.5, 0.995], trim);
        }
    },
    trampoline(g, v) {
        // (its mat gives: trampoline/Trampolines.tsx draws it)
        const r = 1.55, y = TRAMPOLINE_MAT, pad = v < 0.6 ? hex('#3a6ea8') : hex('#4c8a4a');
        ring(g, r, y, 16, pad, r - 0.28);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
            g.tube([x, -0.2, z], [x, 2.4, z], 0.03, 0.03, 5, dim(STEEL, 0.5));
        }
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2;
            g.tube([Math.cos(a) * r, 2.38, Math.sin(a) * r], [Math.cos(b) * r, 2.38, Math.sin(b) * r], 0.02, 0.02, 4, dim(STEEL, 0.5));
            g.tube([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.04, 0.04, 4, pad);
        }
    },
    swing(g, v) {
        const c = v < 0.5 ? WOOD : hex('#a83b32');
        g.tube([-1.3, 2, 0], [1.3, 2, 0], 0.05, 0.05, 6, c);
        for (const x of [-1.3, 1.3]) for (const z of [-0.75, 0.75]) g.tube([x * 1.1, -0.2, z], [x, 2, 0], 0.05, 0.05, 5, c);
        for (const x of [-0.5, 0.5]) {
            for (const d of [-0.2, 0.2]) g.tube([x + d, 0.45, 0.05], [x + d, 2, 0], 0.012, 0.012, 4, DARK);
            g.box([x - 0.22, 0.42, -0.07], [x + 0.22, 0.46, 0.17], DARK);
        }
    },
    table(g, v, _, __, ___, out) {
        // a deck of boards, or slabs, with a table, chairs and sometimes a parasol
        const c = v < 0.5 ? WOOD : WHITE;
        const r = rng(v * 1e6), wood = v < 0.7, floor = wood ? dim(WOOD, 0.85) : GREY, [N, M] = wood ? [1, 13] : [6, 5];
        g.box([-1.6, -0.5, -1.3], [1.6, 0.066, 1.3], dim(floor, 0.62));
        // (between them shows the box's top, a little lower)
        for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) {
            const w = 3.2 / N, d = 2.6 / M, x = -1.6 + i * w, z = -1.3 + k * d, G = wood ? 0.007 : 0.009;
            g.fan([[x + G, 0.08, z + d - G], [x + w - G, 0.08, z + d - G], [x + w - G, 0.08, z + G], [x + G, 0.08, z + G]], [0, 1, 0], dim(floor, 0.88 + r() * 0.24));
        }
        g.box([-0.75, 0.72, -0.45], [0.75, 0.77, 0.45], c);
        for (const x of [-0.65, 0.65]) for (const z of [-0.35, 0.35]) g.box([x - 0.03, 0.08, z - 0.03], [x + 0.03, 0.72, z + 0.03], c);
        for (const [x, s] of [[-0.4, -1], [0.4, -1], [-0.4, 1], [0.4, 1]]) {
            g.box([x - 0.23, 0.45, s * 0.8 - 0.22], [x + 0.23, 0.5, s * 0.8 + 0.22], c);
            g.box([x - 0.23, 0.5, s * 1.02 - 0.03], [x + 0.23, 0.95, s * 1.02 + 0.03], c);
            for (const e of [-0.19, 0.19]) g.box([x + e - 0.02, 0.08, s * 0.8 - 0.02], [x + e + 0.02, 0.45, s * 0.8 + 0.02], c);
        }
        if (v > 0.45) {
            const p = at([WHITE, hex('#b5553f'), hex('#5c7f66'), hex('#c9b074')], v * 11 % 1);
            g.tube([0, 0, 0], [0, 2.5, 0], 0.025, 0.025, 5, WOOD);
            if (!out) {   // (furled)
                g.tube([0, 1.42, 0], [0, 1.62, 0], 0.075, 0.095, 7, p, 0, 0.5, 0, 1, p);
                g.tube([0, 1.62, 0], [0, 2.56, 0], 0.095, 0.02, 7, dim(p, 0.92));
                g.tube([0, 1.78, 0], [0, 1.82, 0], 0.092, 0.09, 7, dim(p, 0.55));
            } else for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, m = (a + b) / 2;
                const A: V3 = [Math.cos(a) * 1.4, 2.15, Math.sin(a) * 1.4], B: V3 = [Math.cos(b) * 1.4, 2.15, Math.sin(b) * 1.4];
                g.fan([A, [0, 2.6, 0], B], [Math.cos(m) * 0.4, 1, Math.sin(m) * 0.4], i % 2 ? p : dim(p, 0.92));
                g.fan([A, B, [0, 2.56, 0]], [0, -1, 0], dim(p, 0.55));
            }
        }
    },
    greenhouse(g, v, _, __, bed) {
        const r = rng(v * 1e6), x = 1.25, z = 0.95, y = 0.25, Y = 1.6, H = 0.62, low = bed === 'earth' ? EARTH.clone().lerp(GLASS, 0.3) : hex('#4f7350'), high = GLASS, W = 0.022;
        g.box([-x, -0.4, -z], [x, y, z], GREY);
        const glass = (p: V3[], n: V3, c: Color[]) => { const k = g.count; p.forEach((q, i) => g.vert(q, n, 0, 0, c[i]!)); for (let i = 1; i + 1 < p.length; i++) g.idx.push(k, k + i, k + i + 1); };
        /** A pane from a to b along a wall that faces `n`, up to `ta` and `tb`: what grows behind it is made out low down, the sky higher up. */
        const wall = (a: [number, number], b: [number, number], ta: number, tb: number, n: V3) => {
            const k = 0.9 + r() * 0.16, on = (p: [number, number], h: number): V3 => [p[0], h, p[1]], mid = y + 0.55;
            glass([on(a, y), on(b, y), on(b, mid), on(a, mid)], n, [dim(low, k * 0.8), dim(low, k * 0.8), dim(low.clone().lerp(high, 0.6), k), dim(low.clone().lerp(high, 0.6), k)]);
            glass([on(a, mid), on(b, mid), on(b, tb), on(a, ta)], n, [dim(low.clone().lerp(high, 0.6), k), dim(low.clone().lerp(high, 0.6), k), dim(high, k), dim(high, k)]);
            // the plants nearest the glass, out of focus: each darkest in its middle, its rim the pane's own colour there
            const m = Math.abs(b[0] - a[0]) > 0.5 ? 2 : 1, foot = dim(low, k * 0.8), half = dim(low.clone().lerp(high, 0.6), k);
            const pane = (up: number) => up < 0.55 ? foot.clone().lerp(half, up / 0.55) : half.clone().lerp(dim(high, k), Math.min(1, (up - 0.55) / (Math.min(ta, tb) - mid)));
            if (bed !== 'earth') for (let i = 0; i < m; i++) {
                const t = (i + 0.35 + r() * 0.3) / m, w = (0.42 + r() * 0.06) / m, h = 0.55 + r() * 0.45, at = (s: number, up: number): V3 => { const q = Math.max(0, Math.min(1, s)); return [a[0] + (b[0] - a[0]) * q + n[0] * 0.006, y + up, a[1] + (b[1] - a[1]) * q + n[2] * 0.006]; };
                const rim = ([[1, 0], [1.1, 0.45], [0.6, 0.9], [-0.1, 1.05], [-0.8, 0.8], [-1.1, 0.4], [-1, 0]] as const).map(([u, v]) => [t + w * u * (0.85 + r() * 0.3), h * v * (0.9 + r() * 0.2)] as const), ripe = r() < 0.4;
                glass([at(t, h * 0.42), ...rim.map(([u, v]) => at(u, v))], n, [dim(LEAF, 0.7 + r() * 0.35), ...rim.map(([, v]) => pane(v))]);
                g.idx.push(g.count - 8, g.count - 1, g.count - 7);
                if (ripe) { const c = hex('#a8604a'), u = t + w * (r() - 0.5) * 0.6, v = h * (0.35 + r() * 0.3), q = 0.03 / Math.hypot(b[0] - a[0], b[1] - a[1]); g.fan([0, 1, 2, 3, 4, 5].map((e) => { const p = at(u + q * Math.cos(e * 1.047), v + 0.03 * Math.sin(e * 1.047)); return [p[0] + n[0] * 0.004, p[1], p[2] + n[2] * 0.004] as V3; }), n, c); }
            }
        };
        const N = 4;
        for (let i = 0; i < N; i++) {
            const a = -x + (2 * x * i) / N, b = a + (2 * x) / N;
            wall([a, z], [b, z], Y, Y, [0, 0, 1]); wall([b, -z], [a, -z], Y, Y, [0, 0, -1]);
            for (const s of [1, -1]) {
                const k = 0.94 + r() * 0.12, p: V3[] = [[a, Y, s * z], [b, Y, s * z], [b, Y + H, 0], [a, Y + H, 0]], c = [dim(high, k * 0.86), dim(high, k * 0.86), dim(high, k * 1.12), dim(high, k * 1.12)];
                glass(s > 0 ? p : p.reverse(), [0, z, s * H], s > 0 ? c : c.reverse());
            }
        }
        for (const s of [1, -1]) for (const [a, b] of [[-z, -0.32], [-0.32, 0], [0, 0.32], [0.32, z]] as const) {
            const top = (w: number) => Y + H * (1 - Math.abs(w) / z), [p, q] = s > 0 ? [b, a] : [a, b];
            wall([s * x, p], [s * x, q], top(p), top(q), [s, 0, 0]);
        }
        // its frame: posts, sills, bars over the roof, and the door's at one end
        for (let i = 0; i <= N; i++) {
            const e = -x + (2 * x * i) / N;
            for (const s of [1, -1]) {
                g.box([e - W, y, s * z - 0.02], [e + W, Y, s * z + 0.02], WHITE);
                const p: V3[] = [[e - W, Y + 0.012, s * z], [e + W, Y + 0.012, s * z], [e + W, Y + H + 0.012, 0], [e - W, Y + H + 0.012, 0]];
                g.fan(s > 0 ? p : p.reverse(), [0, z, s * H], WHITE);
            }
        }
        for (const s of [-1, 1]) g.box([-x - W, Y - 0.03, s * z - 0.03], [x + W, Y + 0.01, s * z + 0.03], WHITE);
        g.box([-x - 0.02, Y + H - 0.01, -0.03], [x + 0.02, Y + H + 0.03, 0.03], WHITE);
        verges(g, x + W, z, Y, H, 0.045, WHITE);
        for (const s of [-1, 1]) g.box([s * x - 0.02, Y - 0.03, -z], [s * x + 0.02, Y + 0.01, z], WHITE);
        for (const e of [-0.32, 0.32]) g.box([x - 0.02, y, e - W], [x + 0.03, Y, e + W], WHITE);
        g.box([x, 0.95, 0.2], [x + 0.06, 1.05, 0.23], DARK);
    },
    grill(g, v) {
        if (v < 0.6) {
            // a kettle: its bowl, the lid on it with a rim where they meet, a handle, three legs, two wheels
            const c = at([DARK, hex('#6e2620'), DARK, hex('#2f4a3c')], (v * 5) % 1), N = 10;
            const profile = [[0.05, 0.56], [0.2, 0.62], [0.28, 0.76], [0.295, 0.785], [0.295, 0.805], [0.265, 0.9], [0.17, 0.985], [0, 1.015]] as const;
            for (let k = 0; k + 1 < profile.length; k++) {
                const [r0, y0] = profile[k]!, [r1, y1] = profile[k + 1]!, up = r0 - r1, col = k === 3 ? STEEL : c;
                // (each corner faces out by its own way round, so that it looks round)
                const from = g.count;
                for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832, x = Math.cos(a), z = Math.sin(a), n: V3 = [x * (y1 - y0), up, z * (y1 - y0)]; g.vert([x * r0, y0, z * r0], n, 0, 0, col); g.vert([x * r1, y1, z * r1], n, 0, 0, col); }
                for (let i = 0; i < N; i++) { const q = from + i * 2; g.idx.push(q, q + 1, q + 2); if (r1) g.idx.push(q + 1, q + 3, q + 2); }
            }
            const feet = [0, 1, 2].map((i): V3 => { const a = 0.52 + i * 2.094; return [Math.cos(a) * 0.3, i === 2 ? 0 : 0.07, Math.sin(a) * 0.3]; });
            for (const f of feet) g.tube(f, [f[0] * 0.55, 0.64, f[2] * 0.55], 0.012, 0.012, 4, STEEL);
            for (const f of feet.slice(0, 2)) wheel(g, f[0], f[2], 0.07);
            ring(g, 0.13, 0.3, 8, dim(STEEL, 0.8));   // (the pan for the ashes)
            g.box([-0.07, 1.045, -0.014], [0.07, 1.068, 0.014], WOOD);
            for (const e of [-0.055, 0.055]) g.box([e - 0.006, 0.99, -0.006], [e + 0.006, 1.045, 0.006], STEEL);
        } else {
            // a gas one: a cupboard with two doors on wheels, a hood, a shelf on each side
            const steel = dim(STEEL, 0.62), front = 0.24;
            g.box([-0.36, 0.1, -0.22], [0.36, 0.78, front], DARK);
            for (const s of [-1, 1]) {
                g.box([s * 0.18 - 0.165, 0.14, front], [s * 0.18 + 0.165, 0.68, front + 0.012], dim(DARK, 1.7));
                g.box([s * 0.04 - 0.008, 0.36, front + 0.012], [s * 0.04 + 0.008, 0.54, front + 0.03], STEEL);
                g.box([s * 0.5 - 0.15, 0.76, -0.2], [s * 0.5 + 0.15, 0.79, 0.2], steel);
                wheel(g, s * 0.385, 0.08, 0.09);
                g.box([s * 0.3 - 0.02, 0, -0.18], [s * 0.3 + 0.02, 0.1, -0.14], DARK);
            }
            g.box([-0.36, 0.72, front], [0.36, 0.82, front + 0.03], steel);
            for (const x of [-0.22, 0, 0.22]) g.box([x - 0.02, 0.75, front + 0.03], [x + 0.02, 0.79, front + 0.05], DARK);
            // the hood, rounded over from its front to its back
            const hood = [[0.24, 0.82], [0.235, 0.95], [0.15, 1.07], [-0.02, 1.11], [-0.2, 1.02], [-0.22, 0.78]] as const;
            for (let k = 0; k + 1 < hood.length; k++) { const [z0, y0] = hood[k]!, [z1, y1] = hood[k + 1]!; g.fan([[-0.35, y0, z0], [0.35, y0, z0], [0.35, y1, z1], [-0.35, y1, z1]], [0, z0 - z1, y1 - y0], k < 3 ? steel : dim(steel, 0.85)); }
            for (const s of [1, -1]) { const p = hood.map(([z, y]): V3 => [s * 0.35, y, z]); g.fan(s > 0 ? p : p.reverse(), [s, 0, 0], DARK); }
            g.box([-0.24, 0.93, 0.27], [0.24, 0.95, 0.29], STEEL);
            for (const s of [-1, 1]) g.box([s * 0.22 - 0.01, 0.93, 0.23], [s * 0.22 + 0.01, 0.95, 0.27], STEEL);
        }
    },
    sandbox(g) {
        for (const s of [-1, 1]) { g.box([-0.8, -0.2, s * 0.75 - 0.08], [0.8, 0.22, s * 0.75 + 0.08], WOOD); g.box([s * 0.75 - 0.08, -0.2, -0.8], [s * 0.75 + 0.08, 0.22, 0.8], WOOD); }
        g.box([-0.7, -0.2, -0.7], [0.7, 0.13, 0.7], hex('#d8c08a'));
        g.tube([0.2, 0.13, 0.1], [0.2, 0.33, 0.1], 0.1, 0.13, 7, PLAY[0]);
    },
    dryer(g) {
        // the rotary clothes line
        g.tube([0, -0.1, 0], [0, 1.9, 0], 0.03, 0.03, 5, STEEL);
        const tip = (i: number): V3 => [Math.cos(i * Math.PI / 2) * 1.2, 1.95, Math.sin(i * Math.PI / 2) * 1.2];
        for (let i = 0; i < 4; i++) {
            g.tube([0, 1.4, 0], tip(i), 0.02, 0.02, 4, STEEL);
            for (const k of [0.6, 0.8, 1]) { const a = tip(i), b = tip(i + 1); g.tube([a[0] * k, 1.4 + 0.55 * k, a[2] * k], [b[0] * k, 1.4 + 0.55 * k, b[2] * k], 0.006, 0.006, 3, WHITE); }
        }
    },
    woodpile(g, v) {
        const r = rng(v * 1e6), BARK = hex('#54402f'), CUT = hex('#c79a63'), N = 9, H = 0.225;
        g.box([-1.17, 0.04, -0.25], [1.17, 0.97, 0.19], dim(BARK, 0.7));
        for (let y = 0; y < 4; y++) for (let i = 0; i < N; i++) {
            // a log's end, sawn, a little out of the pile: four to six corners, bark round it where it is seen from above and the sides
            const x = -1 + i * 0.25 + (y % 2 ? 0.07 : -0.07), up = 0.15 + y * H, out = 0.215 + r() * 0.07, turn = r() * 6.28, c = dim(CUT, 0.72 + r() * 0.42), bark = dim(BARK, 0.8 + r() * 0.5);
            const m = 4 + Math.floor(r() * 3), p = Array.from({ length: m }, (_, q): V3 => { const a = turn + (q * 6.283) / m, d = 0.118 + r() * 0.025; return [x + Math.cos(a) * d, up + Math.sin(a) * d, out]; });
            g.fan(p, [0, 0.1, 1], c);
            p.forEach((a, q) => { const b = p[(q + 1) % m]!, nx = b[1] - a[1], ny = a[0] - b[0]; if (ny > -0.06) g.fan([a, [a[0], a[1], 0.18], [b[0], b[1], 0.18], b], [nx, ny, 0], bark); });
        }
        // its posts, and a roof that sheds the rain
        for (const e of [-1.2, 1.2]) for (const z of [-0.22, 0.18]) g.box([e - 0.035, -0.2, z - 0.035], [e + 0.035, z < 0 ? 1.12 : 1.02, z + 0.035], WOOD);
        const a = 1.02, b = 1.13, T = 0.045, P: V3[] = [[-1.32, a, 0.42], [1.32, a, 0.42], [1.32, b, -0.32], [-1.32, b, -0.32]], Q = P.map(([x, y, z]): V3 => [x, y + T, z]);
        g.fan(Q, [0, 1, 0.15], ROOF); g.fan([...P].reverse(), [0, -1, 0], dim(WOOD, 0.6));
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.fan([P[i]!, P[j]!, Q[j]!, Q[i]!], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i] as V3, dim(ROOF, 0.8)); }
    },
    /** a mound of earth with stones along its front, and what grows in it by the day (`bed`) */
    flowers(g, v, _, __, bed) {
        const r = rng(v * 1e6), B: V3[] = [[-0.7, -0.03, 0.2], [0.7, -0.03, 0.2], [0.7, -0.03, -0.24], [-0.7, -0.03, -0.24]], T: V3[] = [[-0.6, 0.07, 0.13], [0.6, 0.07, 0.13], [0.6, 0.07, -0.15], [-0.6, 0.07, -0.15]];
        g.fan(T, [0, 1, 0], EARTH);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.fan([B[i]!, B[j]!, T[j]!, T[i]!], [[0, 0.8, 0.6], [0.6, 0.8, 0], [0, 0.8, -0.6], [-0.6, 0.8, 0]][i] as V3, dim(EARTH, 0.9)); }
        for (let i = 0; i < 4; i++) { const x = -0.68 + i * 0.34, out = r() * 0.015; g.box([x + 0.008, -0.1, 0.17], [x + 0.332, 0.035 + r() * 0.02, 0.24 + out], dim(EDGE, 0.85 + r() * 0.25)); }
        plants(g, r, bed, at(BLOOM, v), at(BLOOM, (v * 5) % 1));
    },
    /** two boxes of earth to grow vegetables in: a row of each kind, by the day as the flower beds (`bed`) */
    beds(g, v, _, __, bed) {
        const r = rng(v * 1e6), D = 0.05, TOP = 0.35, IN = 0.29;
        for (const z of [-0.65, 0.65]) {
            for (const s of [-1, 1]) {
                g.box([-1, -0.2, z + s * 0.4 - (s > 0 ? D : 0)], [1, TOP, z + s * 0.4 + (s > 0 ? 0 : D)], dim(WOOD, 0.9 + r() * 0.2));
                g.box([s * 1 - (s > 0 ? D : 0), -0.2, z - 0.4 + D], [s * 1 + (s > 0 ? 0 : D), TOP, z + 0.4 - D], dim(WOOD, 0.85 + r() * 0.2));
            }
            g.fan([[-0.96, IN, z + 0.36], [0.96, IN, z + 0.36], [0.96, IN, z - 0.36], [-0.96, IN, z - 0.36]], [0, 1, 0], EARTH);
            for (const row of [-0.18, 0.18]) {
                const kind = Math.floor(r() * 3), n = bed === 'earth' ? 0 : bed === 'stalks' ? 3 : 6;
                for (let i = 0; i < n; i++) {
                    const at: V3 = [-0.8 + (i * 1.6) / (n - 1) + (r() - 0.5) * 0.06, IN, z + row], turn = r() * 6.28, small = bed === 'bulbs' ? 0.4 : bed === 'leaves' ? 0.75 : 1, k = small * (0.85 + r() * 0.3);
                    const green = LEAF.clone().offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.03);
                    if (bed === 'stalks') tuft(g, r, at, turn, 4, 0.12, 0.11, 0.03, dim(STALK, 0.8), DRY);
                    else if (kind === 0) { tuft(g, r, at, turn, 5, 0.09 * k, 0.17 * k, 0.07 * k, dim(green, 0.8), LETTUCE); tuft(g, r, at, turn + 0.6, 3, 0.15 * k, 0.07 * k, 0.06 * k, green, LETTUCE); }   // lettuce
                    else if (kind === 1) tuft(g, r, at, turn, 6, 0.32 * k, 0.09 * k, 0.014, dim(green, 0.7), hex('#6f9a55'));   // onions
                    else tuft(g, r, at, turn, 7, 0.24 * k, 0.15 * k, 0.03, dim(green, 0.6), green);   // carrots
                }
            }
        }
    },
    bins(g) {
        [hex('#2f5a38'), hex('#4b3b2e')].forEach((c, i) => {
            const x = (i - 0.5) * 0.7;
            g.box([x - 0.26, 0.06, -0.3], [x + 0.26, 0.95, 0.28], DARK);
            g.box([x - 0.28, 0.95, -0.33], [x + 0.28, 1.03, 0.32], c);
        });
    },
    /** a dense evergreen, a metre tall: scaled to what it was seen to be, a tall one slimmer for its height */
    thuja(_, v, s, crowns) {
        const r = rng(v * 1e6), c = hsl(0.3 + (v - 0.5) * 0.03, 0.2, 0.42 + (r() - 0.5) * 0.08);
        const w = Math.sqrt(Math.min(1, 3 / s));
        crown(crowns, s, [0, 0.34, 0], [0.16 * w, 0.48, 0.16 * w], 2, 0.07, r, (ny) => dim(c, 0.6 + 0.4 * (ny + 1) / 2));
        crown(crowns, s, [0, 0.66, 0], [0.095 * w, 0.34, 0.095 * w], 1, 0.08, r, (ny) => dim(c, 0.75 + 0.3 * (ny + 1) / 2));
    },
    /** a boulder a metre high */
    stone(g, v) {
        const r = rng(v * 1e6), c = hex('#8b8983').offsetHSL(0, 0, (r() - 0.5) * 0.1);
        g.blob([0, 0.35, 0], [0.85, 0.7, 0.68], 0, 0.2, r, (ny) => dim(c, 0.65 + 0.35 * (ny + 1) / 2));
    },
    // (a villa's, without a flag)
    flagpole(g) {
        g.tube([0, -0.3, 0], [0, 7.88, 0], 0.055, 0.03, 6, WHITE);
        g.box([-0.07, 7.86, -0.07], [0.07, 8, 0.07], hex('#c9a24a'));
        g.box([-0.12, -0.3, -0.12], [0.12, 0.5, 0.12], STEEL);
    },
    mailboxes(g) {
        g.box([-1.2, 0.85, -0.05], [1.2, 0.95, 0.05], WOOD);
        for (const x of [-1, 1]) g.box([x - 0.05, -0.3, -0.05], [x + 0.05, 0.9, 0.05], WOOD);
        for (let i = 0; i < 6; i++) letterbox(g, -1 + i * 0.4, 0.95, 0.17, WHITE);
    },
    mailbox(g, v) {
        const c = at([hex('#26282a'), hex('#2f5a38'), WHITE, hex('#a83b32')], v), post = dim(STEEL, 0.6);
        // a post in a sleeve, with a plate and two brackets under the box
        g.tube([0, -0.2, -0.02], [0, 0.94, -0.02], 0.025, 0.025, 8, post);
        g.tube([0, -0.1, -0.02], [0, 0.07, -0.02], 0.045, 0.034, 8, post);
        g.box([-0.09, 0.938, -0.09], [0.09, 0.95, 0.07], post);
        const low = v * 7 % 1 < 0.4;
        letterbox(g, 0, low ? 1.05 : 0.95, 0.2, c);
        // under some of them an open one for the newspaper
        if (!low) return;
        for (const x of [-0.2, 0.192]) g.box([x, 0.95, -0.12], [x + 0.008, 1.05, 0.13], c);
        g.box([-0.192, 0.95, -0.12], [0.192, 0.958, 0.13], dim(c, 0.8));
        g.fan([[-0.192, 0.958, -0.1], [0.192, 0.958, -0.1], [0.192, 1.05, -0.1], [-0.192, 1.05, -0.1]], [0, 0, 1], dim(c, 0.35));
        g.fan([[0.2, 0.95, -0.12], [-0.2, 0.95, -0.12], [-0.2, 1.05, -0.12], [0.2, 1.05, -0.12]], [0, 0, -1], c);
    },
};

/** A trampoline's mat over the ground (m). */
export const TRAMPOLINE_MAT = 0.75;

/** What you bump into: half width, height, half depth (none: walk through it). */
export const SOLID: Partial<Record<ThingKind, readonly [number, number, number]>> = {
    shed: [1.5, 2.6, 1.1], playhouse: [0.8, 1.6, 0.6], trampoline: [1.3, 0.75, 1.3], table: [0.75, 0.77, 0.45], greenhouse: [1.25, 2, 0.95],
    woodpile: [1.1, 1.1, 0.3], bins: [0.6, 1, 0.3], mailbox: [0.15, 1.25, 0.12], mailboxes: [1.2, 1.25, 0.15], car: [0.88, 1.4, 2.1], beds: [1, 0.36, 1.05], flagpole: [0.12, 8, 0.12],
};

/** What covers the grass it stands on: half its width and half its depth. */
const COVERS: Partial<Record<ThingKind, readonly [number, number]>> = {
    shed: [1.5, 1.1], playhouse: [0.8, 0.9], greenhouse: [1.25, 0.95], woodpile: [1.2, 0.3], beds: [1, 1.05], bins: [0.6, 0.3], table: [1.6, 1.3], sandbox: [0.83, 0.83], flowers: [0.7, 0.26], car: [0.88, 2.1],
};
/** The ground under a garden's things and decks, as strips: no lawn grows through them (nature/lawnPlan.ts). */
export const covered = (gardens: readonly { things: readonly Thing[]; decks?: readonly { a: [number, number]; b: [number, number]; w: number }[] }[]) => gardens.flatMap((g) => [...(g.decks ?? []), ...g.things.flatMap((x) => {
    const half = COVERS[x.kind];
    if (!half) return [];
    const c = Math.cos(x.yaw) * half[0] * x.s, n = Math.sin(x.yaw) * half[0] * x.s;
    return [{ a: [x.x - c, x.z + n] as [number, number], b: [x.x + c, x.z - n] as [number, number], w: 2 * half[1] * x.s }];
})]);

/** A thing's middle and its corners, as big as what one bumps into; a small one's middle alone. */
export function cornersOf(x: { kind: ThingKind; x: number; z: number; yaw: number }): [number, number][] {
    const box = SOLID[x.kind], c = Math.cos(x.yaw), s = Math.sin(x.yaw);
    return [[0, 0], ...(box ? [[-box[0], -box[2]], [box[0], -box[2]], [box[0], box[2]], [-box[0], box[2]]] : [])].map(([a, b]) => [x.x + a! * c + b! * s, x.z - a! * s + b! * c]);
}

/** A thing's model: `leaves` is drawn as the hedges are (hedgeMat), `far` instead of them from far off, `rest` in plain colours. */
export type ThingModel = { rest: Geo } & Leaves;

type Box = { min: V3; max: V3 };
/** Keeps the boxes put in it; those of `among` are left without the faces nobody can see: right before which there is another box, or that lie under one in the ground. */
class Boxes extends Geo {
    readonly all: Box[] = [];
    private readonly among?: readonly Box[];
    constructor(among?: readonly Box[]) { super(); this.among = among; }
    override box(min: V3, max: V3, c: Color, uvAt?: [number, number]) {
        this.all.push({ min, max });
        super.box(min, max, c, uvAt, this.among && ((p, q, n) => !(n[1] < 0 && p[1] <= 0)
            && !this.among!.some((o) => [0, 1, 2].every((k) => Math.min(p[k]!, q[k]!) + n[k]! * 1e-3 >= o.min[k]! - 1e-6 && Math.max(p[k]!, q[k]!) + n[k]! * 1e-3 <= o.max[k]! + 1e-6))));
    }
}

const cache = new Map<string, ThingModel>();

/** A thing's model, in one of eight colourings, `s` times as large, as it is on a `day` of the year (the beds, the greenhouse, the parasol; midsummer unless told). */
export function thingModel(kind: Exclude<ThingKind, 'tree' | 'car' | 'bush'>, v: number, s = 1, day = 180): ThingModel {
    const k = Math.floor(v * 8) % 8, bed = bedLook(day), out = sitsOut(monthOf(day)), key = kind === 'table' ? `${kind}${k}${out}` : kind === 'flowers' || kind === 'beds' || kind === 'greenhouse' ? `${kind}${k}${bed}` : `${kind}${k}`;
    const make = (): ThingModel => {
        const build = (rest: Boxes): ThingModel & { rest: Boxes } => {
            const leaves = new Geo(), far = new Geo();
            BUILD[kind](rest, (k + 0.5) / 8, s, { leaves, far }, bed, out);
            return { rest, leaves, far };
        };
        let made = build(new Boxes());
        if (made.rest.all.length) made = build(new Boxes(made.rest.all));
        const { rest, leaves, far } = made;
        if (s !== 1) for (const g of [rest, leaves, far]) g.pos = g.pos.map((p) => p * s);
        return { rest, leaves, far };
    };
    if (s !== 1) return make();
    let m = cache.get(key);
    if (!m) cache.set(key, m = make());
    return m;
}
