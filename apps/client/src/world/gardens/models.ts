// The things in the gardens: small models of plain coloured boxes and tubes, the front at +z, put
// together into one mesh per tile (gardens.ts). Cheap: 12 to 300 triangles each.
import { Color } from 'three';
import { Geo, hex, hsl, type V3 } from '../nature/geo.ts';
import { LEAVES } from '../nature/barrierGeo.ts';
import { Blades } from '../nature/blades.ts';
import { rng } from '../nature/rand.ts';
import { bedLook, type BedLook } from '../nature/lawnPlan.ts';
import type { Thing, ThingKind } from './plan.ts';

const WHITE = hex('#e9e7e0'), WOOD = hex('#94683f'), GREY = hex('#8d8f90'), DARK = hex('#2b2d2f'), EARTH = hex('#4b3626');
const STEEL = hex('#a9adb0'), GLASS = hex('#b9d3cf'), ROOF = hex('#3a3b3d'), LEAF = hex('#4d7a35');
const EDGE = hex('#857f74'), STALK = hex('#7d6242'), DRY = hex('#9a7f55');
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
function gables(g: Geo, x: number, z: number, y: number, h: number, c: Color) {
    g.fan([[x, y, z], [x, y, -z], [x, y + h, 0]], [1, 0, 0], c);
    g.fan([[-x, y, -z], [-x, y, z], [-x, y + h, 0]], [-1, 0, 0], c);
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
        /** `m` leaves round the clump's middle, each one triangle seen from both sides, `wide` a third of the way up. */
        const tuft = (m: number, h: number, out: number, wide: number, foot: Color, tip: Color) => {
            for (let q = 0; q < m; q++) {
                const a = turn + (q / m) * 6.28 + r() * 0.5, cs = Math.cos(a), sn = Math.sin(a), n: V3 = [cs * 0.5, 1, sn * 0.5], at = g.count, long = 0.75 + r() * 0.5;
                for (const s of [-1, 1]) g.vert([x + cs * out * 0.2 - s * sn * wide, FOOT, z + sn * out * 0.2 + s * cs * wide], n, 0, 0, foot);
                g.vert([x + cs * out * long, FOOT + h * long, z + sn * out * long], n, 0, 0, tip);
                g.idx.push(at, at + 1, at + 2, at, at + 2, at + 1);
            }
        };
        if (look === 'earth') tuft(3, 0.05, 0.05, 0.012, STALK, STALK);
        else if (look === 'stalks') { tuft(5, 0.21 * size, 0.09, 0.014, dim(STALK, 0.7), STALK); tuft(4, 0.045, 0.14, 0.05, dim(STALK, 0.8), DRY); }
        else if (look === 'bulbs') { tuft(3, 0.12 * size, 0.08, 0.026, dim(green, 0.6), green); for (let q = 0; q < 2; q++) {
            const u = x + (q - 0.5) * 0.1, w = z + (r() - 0.5) * 0.08, y = FOOT + 0.13 * size + r() * 0.05, at = g.count;
            for (const p of [[x - 0.008, FOOT, z], [x + 0.008, FOOT, z], [u, y + 0.01, w]] as V3[]) g.vert(p, [0, 1, 0.5], 0, 0, green);   // (its stem)
            g.idx.push(at, at + 1, at + 2, at, at + 2, at + 1);
            bud(u, y, w, r() * 6.28, 0.03, 0.065, k);
        } }
        else {
            tuft(6, 0.15 * size, 0.15, 0.075, dim(green, 0.5), green);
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
const BUILD: Record<Exclude<ThingKind, 'tree' | 'car' | 'bush'>, (g: Geo, v: number, s: number, crowns: Leaves, bed: BedLook) => void> = {
    shed(g, v) {
        const w = at(WALLS, v), x = 1.5, z = 1.1;
        g.box([-x, -0.4, -z], [x, 2, z], w);
        gables(g, x, z, 2, 0.75, w);
        roof(g, x + 0.2, z + 0.2, 1.88, 0.9, ROOF);
        for (const e of [-x, x - 0.1]) g.box([e, 0, z], [e + 0.1, 1.95, z + 0.03], WHITE);
        g.box([-0.55, 0, z], [0.35, 1.8, z + 0.03], dim(w, 0.7));
        g.box([-0.63, 1.8, z], [0.43, 1.9, z + 0.04], WHITE);
        g.box([0.75, 1, z], [1.2, 1.5, z + 0.04], WHITE);
        g.box([0.8, 1.05, z], [1.15, 1.45, z + 0.05], DARK);
    },
    playhouse(g, v) {
        const w = at(WALLS, v);
        g.box([-0.8, -0.3, -0.7], [0.8, 1.15, 0.5], w);
        gables(g, 0.8, 0.6, 1.15, 0.6, w);
        roof(g, 0.95, 0.85, 1.05, 0.8, at(PLAY, v * 7 % 1));
        g.box([-0.8, -0.3, 0.5], [0.8, 0.1, 1], WOOD);
        g.box([-0.2, 0.1, 0.5], [0.3, 1, 0.53], at(PLAY, v * 3 % 1));
        g.box([-0.65, 0.5, 0.5], [-0.35, 0.8, 0.53], DARK);
        g.box([0.45, 0.5, 0.5], [0.68, 0.8, 0.53], DARK);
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
    table(g, v) {
        // a wooden deck with a table, chairs and sometimes a parasol
        const c = v < 0.5 ? WOOD : WHITE;
        g.box([-1.6, -0.5, -1.3], [1.6, 0.08, 1.3], v < 0.7 ? dim(WOOD, 0.85) : GREY);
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
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, m = (a + b) / 2;
                const A: V3 = [Math.cos(a) * 1.4, 2.15, Math.sin(a) * 1.4], B: V3 = [Math.cos(b) * 1.4, 2.15, Math.sin(b) * 1.4];
                g.fan([A, [0, 2.6, 0], B], [Math.cos(m) * 0.4, 1, Math.sin(m) * 0.4], i % 2 ? p : dim(p, 0.92));
                g.fan([A, B, [0, 2.56, 0]], [0, -1, 0], dim(p, 0.55));
            }
        }
    },
    greenhouse(g) {
        const x = 1.25, z = 0.95;
        g.box([-x, -0.4, -z], [x, 0.25, z], GREY);
        g.box([-x + 0.04, 0.25, -z + 0.04], [x - 0.04, 1.6, z - 0.04], GLASS);
        gables(g, x - 0.04, z - 0.04, 1.6, 0.6, GLASS);
        roof(g, x, z, 1.6, 0.62, dim(GLASS, 1.1));
        for (const e of [-x, -x / 3, x / 3, x]) for (const s of [-1, 1]) g.box([e - 0.03, 0.25, s * z - 0.02], [e + 0.03, 1.6, s * z + 0.02], WHITE);
        for (const s of [-1, 1]) g.box([-x, 1.57, s * z - 0.03], [x, 1.63, s * z + 0.03], WHITE);
        g.box([-x - 0.02, 2.18, -0.03], [x + 0.02, 2.24, 0.03], WHITE);
    },
    grill(g, v) {
        if (v < 0.6) {
            g.blob([0, 0.8, 0], [0.28, 0.24, 0.28], 1, 0, () => 0.5, () => DARK);
            for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28; g.tube([Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12], 0.015, 0.015, 4, STEEL); }
        } else {
            g.box([-0.55, 0.1, -0.25], [0.55, 0.85, 0.25], DARK);
            g.box([-0.38, 0.85, -0.25], [0.38, 1.1, 0.25], dim(STEEL, 0.6));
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
        const r = rng(v * 1e6);
        for (let y = 0; y < 4; y++) for (let x = -4; x <= 4; x++) {
            const c = dim(hex('#a5794c'), 0.75 + r() * 0.4), px = x * 0.24 + (y % 2) * 0.11, py = 0.14 + y * 0.22;
            g.box([px - 0.11, py - 0.105, -0.25], [px + 0.11, py + 0.105, 0.22 + r() * 0.06], c);
        }
        g.box([-1.2, 1, -0.3], [1.3, 1.05, 0.42], ROOF);
    },
    /** a mound of earth with stones along its front, and what grows in it by the day (`bed`) */
    flowers(g, v, _, __, bed) {
        const r = rng(v * 1e6), B: V3[] = [[-0.7, -0.03, 0.2], [0.7, -0.03, 0.2], [0.7, -0.03, -0.24], [-0.7, -0.03, -0.24]], T: V3[] = [[-0.6, 0.07, 0.13], [0.6, 0.07, 0.13], [0.6, 0.07, -0.15], [-0.6, 0.07, -0.15]];
        g.fan(T, [0, 1, 0], EARTH);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.fan([B[i]!, B[j]!, T[j]!, T[i]!], [[0, 0.8, 0.6], [0.6, 0.8, 0], [0, 0.8, -0.6], [-0.6, 0.8, 0]][i] as V3, dim(EARTH, 0.9)); }
        for (let i = 0; i < 4; i++) { const x = -0.68 + i * 0.34, out = r() * 0.015; g.box([x + 0.008, -0.1, 0.17], [x + 0.332, 0.035 + r() * 0.02, 0.24 + out], dim(EDGE, 0.85 + r() * 0.25)); }
        plants(g, r, bed, at(BLOOM, v), at(BLOOM, (v * 5) % 1));
    },
    beds(g, v) {
        const r = rng(v * 1e6);
        for (const z of [-0.65, 0.65]) {
            g.box([-1, -0.2, z - 0.4], [1, 0.35, z + 0.4], WOOD);
            g.box([-0.93, 0.3, z - 0.33], [0.93, 0.37, z + 0.33], EARTH);
            for (let i = 0; i < 10; i++) { const x = -0.8 + (i % 5) * 0.4, zz = z + (i < 5 ? -0.16 : 0.16), h = 0.12 + r() * 0.2; g.box([x - 0.09, 0.36, zz - 0.09], [x + 0.09, 0.36 + h, zz + 0.09], LEAF.clone().offsetHSL((r() - 0.5) * 0.08, 0, 0)); }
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

/** A thing's model, in one of eight colourings, `s` times as large, as it is on a `day` of the year (a flower bed; midsummer unless told). */
export function thingModel(kind: Exclude<ThingKind, 'tree' | 'car' | 'bush'>, v: number, s = 1, day = 180): ThingModel {
    const k = Math.floor(v * 8) % 8, bed = bedLook(day), key = kind === 'flowers' ? `${kind}${k}${bed}` : `${kind}${k}`;
    const make = (): ThingModel => {
        const build = (rest: Boxes): ThingModel & { rest: Boxes } => {
            const leaves = new Geo(), far = new Geo();
            BUILD[kind](rest, (k + 0.5) / 8, s, { leaves, far }, bed);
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
