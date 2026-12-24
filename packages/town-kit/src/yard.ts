// Street and garden furniture for hand-placed tile layers (tile.tsx): benches, bins, tree pits,
// lamp posts, bicycles and their hoops, café and picnic tables, hedges and pickets, patios,
// trampolines, swings, sandpits, washing lines, playhouses, greenhouses, compost, refuse houses.
// Plain coloured geometry at world coordinates, all in one mesh (Yard.m), and for what you bump
// into a box in a second one (Yard.solid), for physics. First made for tile +1_+0.
import { Color } from 'three';
import { LocalFrame, frameBox } from './hand.ts';
import { bikePlaces, type BikePlace } from './bike-places.ts';
import { kitShrubs } from './shrub-places.ts';
import { trampolines } from './trampolines.ts';
import type { MeshBuilder, V3 } from './mesh-builder.ts';
import { cylinder } from './parts/cylinder.ts';
import { lathe, type UV } from './parts/lathe.ts';

export type Yard = {
    m: MeshBuilder; solid: MeshBuilder;
    /** height of the ground (or the paving) at a place */
    y: (x: number, z: number) => number;
    /** the month in town, 1..12 */
    month: number;
};

const WOOD = new Color('#8f653f'), GREY_WOOD = new Color('#8b8378'), STEEL = new Color('#8f9497'), DARK = new Color('#2b2d2f'), WHITE = new Color('#eceae3');
const EARTH = new Color('#463527'), LEAF = new Color('#55763a'), BRONZE = new Color('#57553a'), BLACK = new Color('#232426'), STONE = new Color('#a09d96');
const BLOOM = ['#e3b93a', '#8a5bb8', '#e3b93a', '#c9537d', '#eeeae4'].map((c) => new Color(c));
export const BIKES = ['#1d1f22', '#7a1f1c', '#2f4a6b', '#8f9497', '#3b5a41', '#d8d4c8'].map((c) => new Color(c));

/** Garden furniture is out May to September, flowers April to October. */
export const summer = (b: Yard) => b.month >= 5 && b.month <= 9;
export const blooming = (b: Yard) => b.month >= 4 && b.month <= 10;

/** A frame standing on the ground at (x, z): u along `angle` (radians from east towards south). */
export const spot = (b: Yard, x: number, z: number, angle: number) => new LocalFrame(x, z, angle, b.y(x, z));

/** What you bump into, round the middle of `f`. */
const block = (b: Yard, f: LocalFrame, u: number, v: number, h: number) => frameBox(b.solid, f, -u, u, -v, v, -0.3, h, STEEL);

/** A made-up but fixed number 0..1 for a place. */
export function placeChance(x: number, z: number, k = 0): number {
    const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
    return s - Math.floor(s);
}

/** A thin bar between two points in space: three-sided, or four. */
export function bar(m: MeshBuilder, a: V3, c: V3, r: number, col: Color, sides = 3) {
    const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, h = Math.hypot(d[0], d[2]);
    const p: V3 = h > 1e-4 ? [-d[2] / h, 0, d[0] / h] : [1, 0, 0];
    const q: V3 = [(d[1] * p[2] - d[2] * p[1]) / L, (d[2] * p[0] - d[0] * p[2]) / L, (d[0] * p[1] - d[1] * p[0]) / L];
    const at = (e: V3, t: number): V3 => { const s = Math.cos(t) * r, k = Math.sin(t) * r; return [e[0] + p[0] * s + q[0] * k, e[1] + p[1] * s + q[1] * k, e[2] + p[2] * s + q[2] * k]; };
    for (let i = 0; i < sides; i++) {
        const t0 = (i / sides) * Math.PI * 2, t1 = ((i + 1) / sides) * Math.PI * 2, n = at([0, 0, 0], (t0 + t1) / 2);
        m.quad(at(a, t0), at(a, t1), at(c, t1), at(c, t0), col, n);
    }
}

/** A heap of leaves (and flowers) round (cu, cv): a lumpy dome. */
export function leaves(b: Yard, f: LocalFrame, cu: number, cv: number, ru: number, rv: number, y0: number, h: number, col: Color, flowers: Color | null = null, n = 8) {
    const k = cu * 3.1 + cv * 1.7 + f.cx;
    const ring = (r: number, y: number) => Array.from({ length: n }, (_, i) => {
        const t = (i / n) * Math.PI * 2, w = r * (1 + 0.13 * Math.sin(i * 5.3 + k));
        return f.P(cu + Math.cos(t) * w * ru, cv + Math.sin(t) * w * rv, y + h * 0.1 * Math.sin(i * 3.7 + k));
    });
    const lo = ring(0.8, y0), mid = ring(1, y0 + h * 0.5), hi = ring(0.55, y0 + h * 0.92), top = f.P(cu, cv, y0 + h), dark = col.clone().multiplyScalar(0.75);
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, t = ((i + 0.5) / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        b.m.quad(lo[i], lo[j], mid[j], mid[i], dark, f.N(c, s, -0.1));
        b.m.quad(mid[i], mid[j], hi[j], hi[i], col, f.N(c, s, 0.7));
        b.m.tri(hi[i], hi[j], top, col, f.N(c * 0.3, s * 0.3, 1));
    }
    if (!flowers) return;
    // the flowers: little points scattered over the leaves
    for (let i = 0; i < n * 2; i++) {
        const t = i * 2.4 + k, q = Math.sqrt((i + 0.5) / (n * 2)) * 0.95, u = cu + Math.cos(t) * q * ru, v = cv + Math.sin(t) * q * rv;
        const y = y0 + h * (q < 0.55 ? 1 : 1 - (q - 0.55)) + 0.01, r = 0.05 + 0.02 * (i % 3), tip = f.P(u, v, y + 0.05);
        for (let j = 0; j < 3; j++) {
            const w = t + j * 2.094, w1 = w + 2.094;
            b.m.tri(f.P(u + Math.cos(w) * r, v + Math.sin(w) * r, y - 0.04), f.P(u + Math.cos(w1) * r, v + Math.sin(w1) * r, y - 0.04), tip, flowers, f.N(Math.cos(w + 1.05), Math.sin(w + 1.05), 1));
        }
    }
}

const green = (b: Yard) => (blooming(b) ? LEAF : BRONZE);

// ---- the street

/** Norra Esplanaden's big black bowl, full of flowers in the warm half of the year. */
export function bowl(b: Yard, x: number, z: number, k: number) {
    const f = spot(b, x, z, 0);
    lathe(b.m, f, 0, 0, [[0.34, 0], [0.5, 0.2], [0.72, 0.62], [0.66, 0.62], [0.64, 0.56]], BLACK, 12);
    lathe(b.m, f, 0, 0, [[0.66, 0.6], [0.005, 0.605]], EARTH, 12);
    // (three plants, their flowers all of a colour; in the cold half of the year only what is left of them)
    if (blooming(b)) for (let i = 0; i < 3; i++) shrub(b, f.P(Math.cos(i * 2.1 + k) * 0.26, Math.sin(i * 2.1 + k) * 0.26, 0.55), 0.4, 0.42 + 0.12 * placeChance(x, z, i), BLOOM[k % BLOOM.length], true);
    else leaves(b, f, 0, 0, 0.64, 0.64, 0.5, 0.2, green(b), null, 10);
    block(b, f, 0.6, 0.6, 0.66);
}

/** A bench along u, the back on +v: wooden slats on two steel feet. `arms` closes the ends. */
export function bench(b: Yard, x: number, z: number, angle: number, w = 1.8, wood = WOOD, arms = false) {
    const f = spot(b, x, z, angle), m = b.m, h = w / 2;
    for (const u of [-h + 0.12, h - 0.18]) {
        frameBox(m, f, u, u + 0.06, -0.24, 0.26, -0.1, 0.4, DARK);
        frameBox(m, f, u, u + 0.06, 0.2, 0.26, 0.4, 0.82, DARK);
        if (arms) frameBox(m, f, u, u + 0.06, -0.24, 0.2, 0.6, 0.65, DARK);
    }
    for (const v of [-0.26, -0.09, 0.08]) frameBox(m, f, -h, h, v, v + 0.14, 0.4, 0.44, wood);
    for (const y of [0.54, 0.7]) frameBox(m, f, -h, h, 0.16, 0.2, y, y + 0.12, wood);
    frameBox(b.solid, f, -h, h, -0.26, 0.26, -0.2, 0.44, STEEL);
    frameBox(b.solid, f, -h, h, 0.16, 0.26, 0.44, 0.82, STEEL);
}

/** The esplanade's seats: two armchairs with a small table between them, facing -v. */
export function armchairs(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m;
    for (const u of [-0.85, 0.85]) {
        for (const e of [-0.31, 0.27]) {
            frameBox(m, f, u + e, u + e + 0.04, -0.3, -0.26, 0, 0.62, DARK);
            frameBox(m, f, u + e, u + e + 0.04, 0.26, 0.3, 0, 0.85, DARK);
            frameBox(m, f, u + e, u + e + 0.04, -0.3, 0.3, 0.6, 0.64, WOOD);
        }
        for (const v of [-0.28, -0.1, 0.08]) frameBox(m, f, u - 0.28, u + 0.28, v, v + 0.16, 0.4, 0.43, WOOD);
        for (const y of [0.5, 0.66]) frameBox(m, f, u - 0.28, u + 0.28, 0.25, 0.28, y, y + 0.13, WOOD);
    }
    frameBox(m, f, -0.04, 0.04, -0.04, 0.04, 0, 0.5, DARK);
    frameBox(m, f, -0.28, 0.28, -0.28, 0.28, 0.5, 0.53, DARK);
    block(b, f, 1.16, 0.3, 0.6);
}

/** A grey litter bin on a post. */
export function litterBin(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -0.04, 0.04, -0.04, 0.04, -0.1, 0.35, DARK);
    frameBox(b.m, f, -0.2, 0.2, -0.16, 0.16, 0.3, 0.92, STEEL);
    frameBox(b.m, f, -0.23, 0.23, -0.19, 0.19, 0.98, 1.03, DARK);
    for (const u of [-0.2, 0.17]) frameBox(b.m, f, u, u + 0.03, -0.16, 0.16, 0.92, 0.98, DARK);
    block(b, f, 0.2, 0.16, 1);
}

/** The dark sorting bin by the crossing, with a green label on each compartment. */
export function sortingBin(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -0.65, 0.65, -0.22, 0.22, -0.05, 1.15, DARK);
    for (const u of [-0.42, 0, 0.42]) {
        frameBox(b.m, f, u - 0.14, u + 0.14, -0.23, 0.23, 0.9, 1.02, BLACK);
        frameBox(b.m, f, u - 0.14, u + 0.14, -0.235, 0.235, 0.55, 0.76, LEAF);
    }
    block(b, f, 0.65, 0.22, 1.15);
}

/** A steel bollard. */
export function bollard(b: Yard, x: number, z: number) {
    const f = spot(b, x, z, 0.2);
    cylinder(b.m, f, 0, 0, 0.055, -0.1, 0.92, 0, Math.PI * 2, STEEL, 6);
    cylinder(b.m, f, 0, 0, 0.062, 0.74, 0.82, 0, Math.PI * 2, WHITE, 6);
    frameBox(b.m, f, -0.045, 0.045, -0.045, 0.045, 0.9, 0.94, STEEL);
    block(b, f, 0.06, 0.06, 0.94);
}

const BOULDERS = ['#a39a8e', '#8d857c', '#b3aa9e', '#968c80'].map((c) => new Color(c));
/** A boulder of about `r` metres half across, a little lower than wide, `up` metres over the ground (one that lies on others); `colour`: as it was
 *  seen, else one of four greys. */
export function boulder(b: Yard, x: number, z: number, r: number, up = 0, colour?: Color) {
    const f = new LocalFrame(x, z, placeChance(x, z, 1) * 6.28, b.y(x, z) + up), c = colour ?? BOULDERS[Math.floor(placeChance(x, z, 2) * 3.99)]!;
    lathe(b.m, f, 0, 0, [[r * 1.12, -0.1], [r * 1.2, r * 0.38], [r * 0.9, r * 0.76], [r * 0.4, r * 0.9], [0.02, r * 0.92]], c, 7);
    frameBox(b.solid, f, -r, r, -r, r, -0.2, r * 0.85, c);
}

/** A tree's pit in the paving: an edge round bare earth. */
export function treePit(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), s = 0.75;
    frameBox(b.m, f, -s, s, -s, s, -0.1, 0.02, EARTH);
    for (const v of [-s, s]) frameBox(b.m, f, -s - 0.05, s + 0.05, v - 0.05, v + 0.05, -0.1, 0.05, STEEL);
    for (const u of [-s, s]) frameBox(b.m, f, u - 0.05, u + 0.05, -s, s, -0.1, 0.05, STEEL);
}

/** A bed of low planting behind a stone edge, `l` by `w`. */
export function bed(b: Yard, x: number, z: number, angle: number, l: number, w: number, edge = STONE) {
    const f = spot(b, x, z, angle), n = Math.max(2, Math.round(l / 0.75));
    frameBox(b.m, f, -l / 2, l / 2, -w / 2, w / 2, -0.2, 0.14, edge);
    frameBox(b.m, f, -l / 2 + 0.1, l / 2 - 0.1, -w / 2 + 0.1, w / 2 - 0.1, 0.1, 0.15, EARTH);
    for (let i = 0; i < n; i++) {
        const u = -l / 2 + ((i + 0.5) * l) / n;
        const v = ((i % 2) - 0.5) * w * 0.18, high = 0.25 + 0.14 * ((i * 7) % 3);
        if (blooming(b)) shrub(b, f.P(u, v, 0.14), Math.min((l / n) * 0.6, w * 0.42), high * 1.1, i % 3 !== 1 ? BLOOM[i % BLOOM.length]! : null, true);
        else leaves(b, f, u, v, (l / n) * 0.52, w * 0.36, 0.14, high, green(b), null, 7);
    }
    block(b, f, l / 2, w / 2, 0.3);
}

/** The esplanade's tall grey lamp post with its banner's arms along +u; its light is sky/lamps.ts's. Returns its frame. */
export function lampPost(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m;
    cylinder(m, f, 0, 0, 0.1, -0.1, 1.1, 0, Math.PI * 2, STEEL, 8);
    cylinder(m, f, 0, 0, 0.065, 1.1, 5.4, 0, Math.PI * 2, STEEL, 8);
    for (const y of [2.75, 4.35]) bar(m, f.P(0.06, 0, y), f.P(0.78, 0, y), 0.015, STEEL);
    // the lantern over the pavement
    frameBox(m, f, -0.28, 0.28, -0.12, 0.12, 5.4, 5.48, DARK);
    frameBox(m, f, -0.24, 0.24, -0.1, 0.1, 5.36, 5.4, WHITE);
    block(b, f, 0.09, 0.09, 3);
    return f;
}

/** A parked bicycle: wheels along u, centred at (u, v), both on the ground, leaning a little. */
export function bicycle(b: Yard, f: LocalFrame, u: number, v: number, col: Color, lean = 0.06) {
    const m = b.m, R = 0.33, TYRE = 0.02;
    const ground = (du: number) => { const [x, , z] = f.P(u + du, v, 0); return b.y(x, z) - f.base; };
    const rear = ground(-0.52), front = ground(0.52);
    const P = (du: number, y: number, dv = 0) => f.P(u + du, v + dv + y * lean, y + rear + (front - rear) * ((du + 0.52) / 1.04));
    for (const w of [-0.52, 0.52]) for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2, t1 = ((i + 1) / 8) * Math.PI * 2;
        bar(m, P(w + Math.cos(t) * (R - TYRE), R + Math.sin(t) * (R - TYRE)), P(w + Math.cos(t1) * (R - TYRE), R + Math.sin(t1) * (R - TYRE)), TYRE, BLACK);
    }
    for (const [p, q] of [[[-0.52, R], [-0.12, 0.3]], [[-0.12, 0.3], [-0.22, 0.82]], [[-0.22, 0.82], [-0.52, R]], [[-0.12, 0.3], [0.36, 0.78]], [[-0.2, 0.72], [0.36, 0.78]], [[0.36, 0.98], [0.52, R]]] as const)
        bar(m, P(p[0], p[1]), P(q[0], q[1]), 0.02, col);
    bar(m, P(0.34, 1, -0.27), P(0.34, 1, 0.27), 0.016, STEEL);
    bar(m, P(-0.36, 0.87), P(-0.1, 0.89), 0.06, BLACK);
}

/** Where the bicycle that `bicycle` draws at (u, v) stands. */
function placeAt(b: Yard, f: LocalFrame, u: number, v: number, bike: boolean): BikePlace {
    const [x, , z] = f.P(u, v, 0), [rx, , rz] = f.P(u - 0.52, v, 0), [fx, , fz] = f.P(u + 0.52, v, 0), rear = b.y(rx, rz), front = b.y(fx, fz);
    return { x, y: (rear + front) / 2, z, a: Math.atan2(rx - fx, rz - fz), pitch: Math.atan2(front - rear, 1.04), bike };
}

/** A row of `n` steel hoops along u, a bike at some of them. */
export function bikeHoops(b: Yard, x: number, z: number, angle: number, n: number, busy = 0.5) {
    const f = spot(b, x, z, angle), gap = 0.85;
    for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * gap, [px, , pz] = f.P(u, 0, 0), g = spot(b, px, pz, angle + Math.PI / 2);
        for (const e of [-0.4, 0.4]) bar(b.m, g.P(e, 0, -0.1), g.P(e, 0, 0.75), 0.025, STEEL, 4);
        bar(b.m, g.P(-0.42, 0, 0.75), g.P(0.42, 0, 0.75), 0.025, STEEL, 4);
        const bike = placeChance(px, pz) < busy;
        if (bikePlaces.take) bikePlaces.take(placeAt(b, g, 0.1 * (i % 2), 0.16, bike));
        else if (bike) bicycle(b, g, 0.1 * (i % 2), 0.16, BIKES[Math.floor(placeChance(px, pz, 1) * BIKES.length)], -0.05);
    }
    block(b, f, (n * gap) / 2 - 0.1, 0.6, 0.75);
}

/** A round café table with four chairs. */
export function cafeTable(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m;
    frameBox(m, f, -0.03, 0.03, -0.03, 0.03, 0, 0.72, DARK);
    lathe(m, f, 0, 0, [[0.4, 0.7], [0.42, 0.73], [0.005, 0.735]], GREY_WOOD, 10);
    for (let i = 0; i < 4; i++) {
        const [cx, , cz] = f.P(Math.cos((i * Math.PI) / 2) * 0.72, Math.sin((i * Math.PI) / 2) * 0.72, 0), g = new LocalFrame(cx, cz, angle + (i * Math.PI) / 2, f.base);
        for (const [p, q] of [[-0.18, -0.18], [-0.18, 0.16], [0.16, -0.18], [0.16, 0.16]]) frameBox(m, g, p, p + 0.025, q, q + 0.025, 0, p > 0 ? 0.82 : 0.44, DARK);
        frameBox(m, g, -0.2, 0.2, -0.2, 0.2, 0.43, 0.46, GREY_WOOD);
        for (const y of [0.58, 0.72]) frameBox(m, g, 0.16, 0.18, -0.18, 0.18, y, y + 0.09, GREY_WOOD);
    }
    block(b, f, 0.42, 0.42, 0.74);
}

/** A picnic table with its benches on both sides. */
export function picnicTable(b: Yard, x: number, z: number, angle: number, wood = WOOD) {
    const f = spot(b, x, z, angle), m = b.m;
    for (const v of [-0.36, -0.12, 0.12]) frameBox(m, f, -0.9, 0.9, v, v + 0.22, 0.71, 0.75, wood);
    for (const s of [-1, 1]) frameBox(m, f, -0.9, 0.9, s * 0.75 - 0.13, s * 0.75 + 0.13, 0.43, 0.47, wood);
    for (const u of [-0.62, 0.62]) {
        for (const s of [-1, 1]) bar(m, f.P(u, s * 0.22, 0.71), f.P(u, s * 0.6, -0.05), 0.045, wood, 4);
        frameBox(m, f, u - 0.03, u + 0.03, -0.8, 0.8, 0.36, 0.43, wood);
    }
    block(b, f, 0.9, 0.36, 0.75);
    for (const s of [-1, 1]) frameBox(b.solid, f, -0.9, 0.9, s * 0.75 - 0.13, s * 0.75 + 0.13, -0.2, 0.47, wood);
}

// ---- gardens and courtyards

/** A clipped hedge through world points, `w` wide and `h` high. */
export function hedge(b: Yard, pts: readonly UV[], w = 0.7, h = 1.3) {
    const dark = new Color('#3f5c2e'), mid = new Color('#48672f'), light = new Color('#54743a');
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.1));
        const angle = Math.atan2(bz - az, bx - ax), s = L / n / 2;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, f = spot(b, ax + (bx - ax) * t, az + (bz - az) * t, angle);
            const top = h, hw = w / 2, c = (i * 7 + k) % 5 < 2 ? mid : dark;
            for (const v of [-1, 1]) {
                b.m.quad(f.P(-s, v * hw, -0.2), f.P(s, v * hw, -0.2), f.P(s, v * hw, top - 0.15), f.P(-s, v * hw, top - 0.15), c, f.N(0, v, 0));
                b.m.quad(f.P(-s, v * hw, top - 0.15), f.P(s, v * hw, top - 0.15), f.P(s, v * (hw - 0.14), top), f.P(-s, v * (hw - 0.14), top), light, f.N(0, v * 0.7, 0.7));
            }
            b.m.quad(f.P(-s, -hw + 0.14, top), f.P(s, -hw + 0.14, top), f.P(s, hw - 0.14, top), f.P(-s, hw - 0.14, top), light, [0, 1, 0]);
            for (const e of [-1, 1]) if (e < 0 ? i === 0 : i === n - 1) b.m.quad(f.P(e * s, -hw, -0.2), f.P(e * s, hw, -0.2), f.P(e * s, hw - 0.14, top), f.P(e * s, -hw + 0.14, top), dark, f.N(e, 0, 0));
        }
        const f = spot(b, (ax + bx) / 2, (az + bz) / 2, angle);
        frameBox(b.solid, f, -L / 2, L / 2, -w / 2, w / 2, -1, h, dark);
    }
}

/** A low picket fence through world points. */
export function pickets(b: Yard, pts: readonly UV[], col = WHITE, h = 0.95) {
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2)), angle = Math.atan2(bz - az, bx - ax), s = L / n / 2;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, f = spot(b, ax + (bx - ax) * t, az + (bz - az) * t, angle);
            frameBox(b.m, f, -s - 0.05, -s + 0.05, -0.05, 0.05, -0.3, h + 0.08, col);
            for (const y of [0.28, h - 0.22]) frameBox(b.m, f, -s, s, -0.02, 0.02, y, y + 0.08, col);
            for (let u = -s + 0.16; u < s - 0.06; u += 0.2) {
                b.m.quad(f.P(u, 0.025, 0.06), f.P(u + 0.09, 0.025, 0.06), f.P(u + 0.09, 0.025, h), f.P(u, 0.025, h), col, f.N(0, 1, 0));
                b.m.quad(f.P(u, -0.025, 0.06), f.P(u + 0.09, -0.025, 0.06), f.P(u + 0.09, -0.025, h), f.P(u, -0.025, h), col, f.N(0, -1, 0));
            }
        }
        const f = spot(b, (ax + bx) / 2, (az + bz) / 2, angle);
        frameBox(b.solid, f, -L / 2, L / 2, -0.06, 0.06, -1, h, col);
    }
}

/** A wooden deck with a table, four chairs and, on some, a parasol: in summer. In winter the bare deck and table. */
export function patio(b: Yard, x: number, z: number, angle: number, parasol: Color | null, wood = GREY_WOOD) {
    const f = spot(b, x, z, angle), m = b.m, c = parasol ? WOOD : WHITE;
    frameBox(m, f, -1.7, 1.7, -1.4, 1.4, -0.4, 0.1, wood);
    frameBox(b.solid, f, -1.7, 1.7, -1.4, 1.4, -0.4, 0.1, wood);
    frameBox(m, f, -0.75, 0.75, -0.45, 0.45, 0.8, 0.84, c);
    for (const u of [-0.65, 0.65]) for (const v of [-0.35, 0.35]) frameBox(m, f, u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.1, 0.8, c);
    frameBox(b.solid, f, -0.75, 0.75, -0.45, 0.45, 0, 0.84, c);
    if (!summer(b)) return;
    for (const [u, s] of [[-0.38, -1], [0.38, -1], [-0.38, 1], [0.38, 1]]) {
        frameBox(m, f, u - 0.22, u + 0.22, s * 0.75 - 0.21, s * 0.75 + 0.21, 0.53, 0.57, c);
        frameBox(m, f, u - 0.22, u + 0.22, s * 0.95 - 0.02, s * 0.95 + 0.02, 0.57, 1.0, c);
        for (const e of [-0.19, 0.19]) for (const w of [0.58, 0.92]) frameBox(m, f, u + e - 0.02, u + e + 0.02, s * w - 0.02, s * w + 0.02, 0.1, 0.53, c);
    }
    if (!parasol) return;
    bar(m, f.P(0, 0, 0.84), f.P(0, 0, 2.6), 0.03, WOOD);
    for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2, t1 = ((i + 1) / 8) * Math.PI * 2, P = (w: number): V3 => f.P(Math.cos(w) * 1.45, Math.sin(w) * 1.45, 2.2), col = i % 2 ? parasol : parasol.clone().multiplyScalar(0.9);
        m.tri(P(t), P(t1), f.P(0, 0, 2.7), col, f.N(Math.cos(t), Math.sin(t), 2));
        m.tri(P(t), P(t1), f.P(0, 0, 2.68), col.clone().multiplyScalar(0.6), f.N(0, 0, -1));
    }
}

/** A trampoline with its net's posts, in the warm half of the year. */
export function trampoline(b: Yard, x: number, z: number, pad: Color) {
    if (!blooming(b)) return;
    const f = spot(b, x, z, 0), m = b.m, r = 1.55, y = 0.78, n = 12;
    for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, P = (w: number, q: number, h: number): V3 => f.P(Math.cos(w) * q, Math.sin(w) * q, h);
        if (!trampolines.take) m.tri(P(t, r - 0.28, y), P(t1, r - 0.28, y), f.P(0, 0, y - 0.04), BLACK, [0, 1, 0]);
        m.quad(P(t, r, y), P(t1, r, y), P(t1, r - 0.28, y), P(t, r - 0.28, y), pad, [0, 1, 0]);
        m.quad(P(t, r, y), P(t1, r, y), P(t1, r, y - 0.12), P(t, r, y - 0.12), pad, f.N(Math.cos(t), Math.sin(t), 0));
        if (!trampolines.take) m.tri(P(t, r, y - 0.02), P(t1, r, y - 0.02), f.P(0, 0, y - 0.06), BLACK, [0, -1, 0]);
        bar(m, P(t, r, 2.4), P(t1, r, 2.4), 0.02, DARK);
        if (i % 2 === 0) bar(m, P(t, r, -0.2), P(t, r, 2.4), 0.03, DARK, 4);
    }
    block(b, f, 1.2, 1.2, y);
    trampolines.take?.({ x, y: b.y(x, z) + y, z });
}

/** A swing frame with two swings, along u. */
export function swings(b: Yard, x: number, z: number, angle: number, col = WOOD) {
    const f = spot(b, x, z, angle), m = b.m;
    bar(m, f.P(-1.5, 0, 2.1), f.P(1.5, 0, 2.1), 0.06, col, 4);
    for (const u of [-1.5, 1.5]) for (const v of [-0.85, 0.85]) bar(m, f.P(u * 1.08, v, -0.2), f.P(u, 0, 2.1), 0.05, col, 4);
    for (const u of [-0.65, 0.65]) {
        for (const e of [-0.2, 0.2]) bar(m, f.P(u + e, 0.05, 0.47), f.P(u + e, 0, 2.1), 0.012, STEEL);
        frameBox(m, f, u - 0.22, u + 0.22, -0.06, 0.16, 0.44, 0.48, BLACK);
    }
    for (const u of [-1.55, 1.55]) frameBox(b.solid, f, u - 0.1, u + 0.1, -0.85, 0.85, -0.2, 1.2, col);
}

/** A sandbox with a wooden edge and a couple of forgotten toys. */
export function sandbox(b: Yard, x: number, z: number, angle: number, s = 1.2) {
    const f = spot(b, x, z, angle), m = b.m;
    for (const e of [-s, s]) { frameBox(m, f, -s - 0.1, s + 0.1, e - 0.1, e + 0.1, -0.2, 0.26, WOOD); frameBox(m, f, e - 0.1, e + 0.1, -s, s, -0.2, 0.26, WOOD); }
    frameBox(m, f, -s, s, -s, s, -0.2, 0.12, new Color('#cdb684'));
    lathe(m, f, 0.4, 0.2, [[0.1, 0.12], [0.13, 0.3]], new Color('#c94b3c'), 6);
    bar(m, f.P(-0.4, -0.3, 0.16), f.P(-0.1, -0.5, 0.15), 0.04, new Color('#e2b23a'));
    block(b, f, s + 0.1, s + 0.1, 0.26);
}

/** A rotary clothes line; washing hangs on it on some days in the warm half of the year. */
export function dryer(b: Yard, x: number, z: number) {
    const f = spot(b, x, z, placeChance(x, z) * 1.5), m = b.m, tip = (i: number, k: number): V3 => f.P(Math.cos(i * Math.PI / 2) * 1.2 * k, Math.sin(i * Math.PI / 2) * 1.2 * k, 1.4 + 0.5 * k);
    bar(m, f.P(0, 0, -0.1), f.P(0, 0, 1.9), 0.03, STEEL, 4);
    for (let i = 0; i < 4; i++) {
        bar(m, f.P(0, 0, 1.4), tip(i, 1), 0.02, STEEL);
        for (const k of [0.6, 1]) bar(m, tip(i, k), tip(i + 1, k), 0.008, WHITE);
        if (!summer(b) || i > 1) continue;
        const p = tip(i, 1), q = tip(i + 1, 1);
        for (let j = 0; j < 3; j++) {
            const at = (t: number, d: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - d, p[2] + (q[2] - p[2]) * t];
            const t = 0.1 + j * 0.29, w = 0.18 + 0.05 * (j % 2), d = 0.45 + 0.15 * ((i + j) % 3), col = [WHITE, BLOOM[1], BIKES[2]][(i + j) % 3];
            for (const s of [-1, 1]) m.quad(at(t, 0), at(t + w, 0), at(t + w, d), at(t, d), col, [s, 0, s * 0.3]);
        }
    }
    block(b, f, 0.05, 0.05, 1.9);
}

/** The flats' carpet-beating rack (piskställning): two steel bars between posts, along u. */
export function carpetRack(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), green_ = new Color('#4c6b55');
    for (const u of [-1.3, 1.3]) {
        bar(b.m, f.P(u, 0, -0.2), f.P(u, 0, 1.55), 0.04, green_, 4);
        bar(b.m, f.P(u, -0.35, 1.2), f.P(u, 0.35, 1.2), 0.03, green_, 4);
    }
    for (const [v, y] of [[-0.35, 1.2], [0.35, 1.2], [0, 1.55]]) bar(b.m, f.P(-1.3, v, y), f.P(1.3, v, y), 0.03, green_, 4);
    block(b, f, 1.35, 0.3, 1.5);
}

/** A little playhouse with a red roof, its door on -v. */
export function playhouse(b: Yard, x: number, z: number, angle: number, wall: Color) {
    const f = spot(b, x, z, angle), m = b.m, roof = new Color('#8f3a2c');
    frameBox(m, f, -0.85, 0.85, -0.7, 0.7, -0.3, 1.15, wall);
    for (const s of [-1, 1]) {
        m.tri(f.P(s * 0.85, -0.7, 1.15), f.P(s * 0.85, 0.7, 1.15), f.P(s * 0.85, 0, 1.75), wall, f.N(s, 0, 0));
        for (const k of [1, -1]) m.quad(f.P(-1, s * 0.88, 1.03), f.P(1, s * 0.88, 1.03), f.P(1, 0, 1.82), f.P(-1, 0, 1.82), roof, f.N(0, s * k * 0.6, 0.8 * k));
        frameBox(m, f, s * 0.8 - 0.06, s * 0.8 + 0.06, -0.73, -0.7, 0, 1.15, WHITE);
    }
    frameBox(m, f, -0.25, 0.25, -0.73, -0.7, 0, 0.98, WHITE);
    for (const u of [-0.52, 0.52]) frameBox(m, f, u - 0.15, u + 0.15, -0.73, -0.7, 0.5, 0.82, BLACK);
    block(b, f, 0.85, 0.7, 1.5);
}

/** A small greenhouse of glass on a low wall, along u. */
export function greenhouse(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m, glass = new Color('#b4cdc8'), U = 1.3, V = 0.95;
    frameBox(m, f, -U, U, -V, V, -0.3, 0.3, STONE);
    frameBox(m, f, -U + 0.03, U - 0.03, -V + 0.03, V - 0.03, 0.3, 1.6, glass);
    for (const s of [-1, 1]) {
        m.tri(f.P(s * (U - 0.03), -V, 1.6), f.P(s * (U - 0.03), V, 1.6), f.P(s * (U - 0.03), 0, 2.2), glass, f.N(s, 0, 0));
        m.quad(f.P(-U, s * V, 1.6), f.P(U, s * V, 1.6), f.P(U, 0, 2.22), f.P(-U, 0, 2.22), glass, f.N(0, s * 0.6, 0.8));
        for (const u of [-U, -U / 3, U / 3, U]) {
            frameBox(m, f, u - 0.025, u + 0.025, s * V - 0.02, s * V + 0.02, 0.3, 1.6, WHITE);
            bar(m, f.P(u, s * V, 1.62), f.P(u, 0, 2.23), 0.02, WHITE);
        }
        bar(m, f.P(-U, s * V, 1.6), f.P(U, s * V, 1.6), 0.03, WHITE);
    }
    bar(m, f.P(-U, 0, 2.23), f.P(U, 0, 2.23), 0.03, WHITE);
    frameBox(m, f, U - 0.02, U + 0.01, -0.35, 0.35, 0, 1.85, WHITE);
    frameBox(m, f, U, U + 0.02, -0.28, 0.28, 0.25, 1.75, glass);
    block(b, f, U, V, 2);
}

/** Raised vegetable beds, `n` side by side along v. */
export function beds(b: Yard, x: number, z: number, angle: number, n = 2) {
    const f = spot(b, x, z, angle);
    for (let k = 0; k < n; k++) {
        const v = (k - (n - 1) / 2) * 1.35;
        frameBox(b.m, f, -1.1, 1.1, v - 0.42, v + 0.42, -0.2, 0.34, GREY_WOOD);
        frameBox(b.m, f, -1.03, 1.03, v - 0.35, v + 0.35, 0.3, 0.36, EARTH);
        if (blooming(b)) for (let i = 0; i < 4; i++) leaves(b, f, -0.78 + i * 0.52, v, 0.2, 0.24, 0.34, 0.2 + 0.12 * ((i + k) % 3), LEAF, null, 6);
        frameBox(b.solid, f, -1.1, 1.1, v - 0.42, v + 0.42, -0.2, 0.36, WOOD);
    }
}

/** A stack of firewood under a little roof, along u. */
export function woodpile(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), cut = new Color('#b58a58');
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
        const u = -1 + i * 0.27 + (k % 2) * 0.1, y = 0.02 + k * 0.23;
        frameBox(b.m, f, u, u + 0.22, -0.3 + 0.04 * ((i + k) % 3), 0.28, y, y + 0.2, cut.clone().multiplyScalar(0.7 + 0.4 * placeChance(i, k)));
    }
    b.m.quad(f.P(-1.2, -0.45, 1.1), f.P(1.3, -0.45, 1.1), f.P(1.3, 0.4, 1.25), f.P(-1.2, 0.4, 1.25), DARK, f.N(0, -0.2, 1));
    for (const [u, v, h] of [[-1.12, -0.36, 1.1], [1.2, -0.36, 1.1], [-1.12, 0.32, 1.23], [1.2, 0.32, 1.23]]) frameBox(b.m, f, u - 0.04, u + 0.04, v - 0.04, v + 0.04, -0.2, h, GREY_WOOD);
    block(b, f, 1.2, 0.35, 1.1);
}

/** A compost of slats and, beside it, an upturned wheelbarrow. */
export function compost(b: Yard, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    for (const y of [0.05, 0.32, 0.59]) for (const s of [-1, 1]) { frameBox(b.m, f, -0.6, 0.6, s * 0.57 - 0.03, s * 0.57 + 0.03, y, y + 0.2, GREY_WOOD); frameBox(b.m, f, s * 0.57 - 0.03, s * 0.57 + 0.03, -0.6, 0.6, y, y + 0.2, GREY_WOOD); }
    leaves(b, f, 0, 0, 0.56, 0.56, 0.2, 0.45, new Color('#5d4a30'), null, 6);
    block(b, f, 0.6, 0.6, 0.8);
}

/** A kettle grill. */
export function grill(b: Yard, x: number, z: number) {
    if (!summer(b)) return;
    const f = spot(b, x, z, 0);
    lathe(b.m, f, 0, 0, [[0.06, 0.6], [0.27, 0.8], [0.27, 0.86], [0.06, 1.06], [0.005, 1.07]], BLACK, 8);
    for (let i = 0; i < 3; i++) bar(b.m, f.P(Math.cos(i * 2.1) * 0.32, Math.sin(i * 2.1) * 0.32, 0), f.P(Math.cos(i * 2.1) * 0.1, Math.sin(i * 2.1) * 0.1, 0.68), 0.016, STEEL);
}

/** One shrub, `r` m out and `h` high, its foot at `y`; with `full`, a plant that is mostly flowers. In the game it is one of the gardens' bushes (shrub-places.ts), here a lump of leaves as `leaves` draws them. */
export function shrub(b: Yard, [x, y, z]: [number, number, number], r: number, h: number, flowers: Color | null = null, full = false) {
    if (kitShrubs.take) kitShrubs.take({ x, y, z, r, h, flowers, full });
    else leaves(b, new LocalFrame(x, z, 0, y), 0, 0, r, r, 0, h, green(b), flowers, 7);
}

/** Round shrubs in a row between two points. In the game they are the gardens' bushes (shrub-places.ts). */
export function shrubs(b: Yard, from: UV, to: UV, n: number, r = 0.55, flowers: Color | null = null) {
    for (let i = 0; i < n; i++) {
        const t = n > 1 ? i / (n - 1) : 0.5, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t, k = r * (0.8 + 0.4 * placeChance(x, z));
        if (kitShrubs.take) kitShrubs.take({ x, y: b.y(x, z), z, r: k, flowers });
        else leaves(b, spot(b, x, z, 0), 0, 0, k, k, -0.05, k * 1.7, green(b), summer(b) ? flowers : null, 7);
    }
}

/** A refuse house: boards, a low roof, double doors on -v. */
export function refuseHouse(b: Yard, x: number, z: number, angle: number, wall: Color) {
    const f = spot(b, x, z, angle), m = b.m, U = 2.2, V = 1.4;
    frameBox(m, f, -U, U, -V, V, -0.5, 2.25, wall);
    for (let u = -U; u <= U + 0.01; u += 0.55) for (const v of [-V, V]) frameBox(m, f, u - 0.04, u + 0.04, v - 0.02, v + 0.02, -0.3, 2.25, wall.clone().multiplyScalar(0.85));
    frameBox(m, f, -U - 0.25, U + 0.25, -V - 0.25, V + 0.25, 2.25, 2.4, DARK);
    frameBox(m, f, -0.95, 0.95, -V - 0.04, -V, 0, 2.05, wall.clone().multiplyScalar(0.65));
    frameBox(m, f, -0.02, 0.02, -V - 0.06, -V, 0, 2.05, WHITE);
    block(b, f, U, V, 2.4);
}
