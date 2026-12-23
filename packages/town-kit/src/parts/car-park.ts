// What stands in a shopping centre's car parks: tall twin lamps, trolley shelters, billboards, flags,
// planters, parking signs, containers and racks. World coordinates, into a Yard (m: drawn, solid:
// bumped into) and, for see-through sheets, a second builder. Made for Handelsplatsen.
import { Color } from 'three';
import { frameBox } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';
import { bar, blooming, leaves, spot, type Yard } from '../yard.ts';
import { lathe } from './lathe.ts';

const GALV = new Color('#a3a9ac'), DARK = new Color('#2c2f32'), CONCRETE = new Color('#b5b2aa'), OAK = new Color('#8a6f55'), HOOP = new Color('#5d4a38'), EARTH = new Color('#463527');
const LEAF = new Color('#55763a'), DRY = new Color('#6b6048'), WHITE = new Color('#e9e9e6'), BLUE = new Color('#1b57a6'), HANDLE = new Color('#c8262b'), TIMBER = new Color('#b8915f'), CURB = new Color('#a9a69e');
/** A trolley shelter's grey plastic and its hoops, as seen; and so far in (m) its trolleys are drawn whole. */
export const PLASTIC = new Color('#a9abaa');
const HOOP_ALU = new Color('#d3d6d8'), SEEN_IN = 1.5;
const BLOOM = [new Color('#b8456f'), new Color('#d9c24a'), new Color('#8a5bb8')];
/** Where a lamp shines, for the game's addLamps: the place, how far it reaches, how bright. */
export type LampSpot = { x: number; y: number; z: number; r: number; k: number };

/** A lamp post 10 m tall with a head on an arm either way along u (or one way only). */
export function tallLamp(b: Yard, x: number, z: number, angle: number, lamps: LampSpot[], twin = true, h = 10) {
    const f = spot(b, x, z, angle);
    bar(b.m, f.P(0, 0, -0.2), f.P(0, 0, h * 0.42), 0.1, GALV, 6);
    bar(b.m, f.P(0, 0, h * 0.42), f.P(0, 0, h), 0.065, GALV, 6);
    for (const s of twin ? [-1, 1] : [1]) {
        bar(b.m, f.P(0, 0, h - 0.05), f.P(s * 1.1, 0, h + 0.1), 0.04, GALV, 4);
        frameBox(b.m, f, Math.min(s * 0.9, s * 1.7), Math.max(s * 0.9, s * 1.7), -0.14, 0.14, h + 0.04, h + 0.16, DARK);
        const p = f.P(s * 1.5, 0, h - 0.2);
        lamps.push({ x: p[0], y: p[1], z: p[2], r: 13, k: 0.8 });
    }
    frameBox(b.solid, f, -0.12, 0.12, -0.12, 0.12, -0.3, 4, GALV);
}

/** A trolley shelter `l` long (along u) and `w` wide, with its rows of trolleys: one round arch of plastic down to the ground on both long
 *  sides, on aluminium hoops a metre apart, open at both ends (Handelsplatsen, seen in Street View's pictures of October 2019 and May
 *  2026). `glass`: a see-through mesh's builder for the plastic; without one it is drawn with the rest, not see-through, and of the
 *  trolleys farther in only the handles, which are all one sees of them from the ends. */
export function trolleyShelter(b: Yard, glass: MeshBuilder | null, x: number, z: number, angle: number, l: number, w: number) {
    const f = spot(b, x, z, angle), n = 10, H = 2.35;
    // (a little fuller than half a circle: a trolley and whoever pushes it go in under it)
    const prof = Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = (Math.PI * i) / n, c = Math.cos(t); return [-Math.sign(c) * Math.abs(c) ** 0.8 * (w / 2), Math.sin(t) ** 0.8 * H]; });
    for (let i = 0; i < n; i++) {
        const [v0, y0] = prof[i], [v1, y1] = prof[i + 1];
        const at = [f.P(-l / 2, v0, y0), f.P(l / 2, v0, y0), f.P(l / 2, v1, y1), f.P(-l / 2, v1, y1)] as const, out = f.N(0, (v0 + v1) / 2, (y0 + y1) / 2 - 0.6);
        if (glass) glass.quad(...at, WHITE, out);
        else { b.m.quad(...at, PLASTIC, out); b.m.quad(...at, PLASTIC, [-out[0], -out[1], -out[2]]); }
    }
    const hoops = Math.max(2, Math.round(l));
    for (let k = 0; k <= hoops; k++) {
        const u = -l / 2 + (l * k) / hoops;
        for (let i = 0; i < n; i++) bar(b.m, f.P(u, ...prof[i]), f.P(u, ...prof[i + 1]), 0.03, HOOP_ALU);
        for (const v of [-w / 2, w / 2]) bar(b.m, f.P(u, v, -0.2), f.P(u, v, 0.02), 0.03, HOOP_ALU);
    }
    for (const v of [-w / 2, w / 2]) frameBox(b.solid, f, -l / 2, l / 2, v - 0.04, v + 0.04, -0.3, 2, GALV);
    // trolleys pushed into each other, in lanes
    const lanes = w > 2.4 ? [-w / 4, w / 4] : [0];
    for (const v of lanes) {
        const u0 = -l / 2 + 0.5, u1 = l / 2 - 1.6;
        for (const y of [0.28, 0.42, 0.95]) for (const e of [-0.24, 0.24]) bar(b.m, f.P(u0, v + e, y), f.P(u1, v + e, y), 0.014, GALV);
        for (let u = u0; u <= u1; u += 0.3) {
            if (glass || u < u0 + SEEN_IN || u > u1 - SEEN_IN) frameBox(b.m, f, u, u + 0.03, v - 0.25, v + 0.25, 0.45, 0.95, GALV);
            bar(b.m, f.P(u, v - 0.27, 1), f.P(u, v + 0.27, 1), 0.02, HANDLE);
        }
        frameBox(b.solid, f, u0, u1, v - 0.27, v + 0.27, -0.2, 1, GALV);
    }
}

/** A billboard on two posts, its board along u: returns where its two faces are (left and right bottom corners, seen from in front). */
export function billboard(b: Yard, x: number, z: number, angle: number, w = 4.6, h = 2.3, up = 1.5): [V3, V3][] {
    const f = spot(b, x, z, angle), t = 0.14;
    for (const u of [-w / 2 - 0.12, w / 2 + 0.12]) { bar(b.m, f.P(u, 0, -0.2), f.P(u, 0, up + h + 0.15), 0.08, GALV, 6); frameBox(b.solid, f, u - 0.1, u + 0.1, -0.1, 0.1, -0.3, up + h, GALV); }
    frameBox(b.m, f, -w / 2, w / 2, -t, t, up, up + h, GALV);
    frameBox(b.m, f, -w / 2, w / 2, -0.35, 0.35, up + h + 0.08, up + h + 0.14, GALV);
    frameBox(b.solid, f, -w / 2, w / 2, -t, t, up, up + h, GALV);
    // the island it stands on
    frameBox(b.m, f, -w / 2 - 0.7, w / 2 + 0.7, -0.6, 0.6, -0.2, 0.12, CURB);
    const o = t + 0.012, y = up + 0.06;
    return [[f.P(-w / 2 + 0.06, o, y), f.P(w / 2 - 0.06, o, y)], [f.P(w / 2 - 0.06, -o, y), f.P(-w / 2 + 0.06, -o, y)]];
}

/** A white flagpole, slimmer to its top, on its hinge, with its line, cleat and ball, and a tall flag hanging out along u; returns the flag's two faces (bottom corners). */
export function flagpole(b: Yard, x: number, z: number, angle: number, colour: Color, h = 9, w = 1.2, tall = 3.4): [V3, V3][] {
    const f = spot(b, x, z, angle), y = h - tall - 0.2;
    lathe(b.m, f, 0, 0, [[0.06, 0], [0.058, h * 0.3], [0.034, h], [0.03, h + 0.01], [0.052, h + 0.045], [0.052, h + 0.085], [0.005, h + 0.12]], WHITE, 8);
    lathe(b.m, f, 0, 0, [[0.2, -0.2], [0.2, 0.03], [0.005, 0.035]], CONCRETE, 10);
    for (const s of [-1, 1]) frameBox(b.m, f, -0.05, 0.05, s * 0.074 - 0.007, s * 0.074 + 0.007, 0, 0.55, GALV);
    for (const up of [0.16, 0.42]) bar(b.m, f.P(0, -0.1, up), f.P(0, 0.1, up), 0.014, GALV, 6);
    // the line, down to its cleat, on the side the flag isn't
    bar(b.m, f.P(-0.075, 0, 1.18), f.P(-0.045, 0, h - 0.06), 0.006, WHITE, 3);
    bar(b.m, f.P(-0.075, 0, 1.06), f.P(-0.075, 0, 1.3), 0.012, GALV, 4);
    frameBox(b.m, f, -0.07, -0.05, -0.012, 0.012, 1.16, 1.2, GALV);
    b.m.quad(f.P(0.06, 0.005, y), f.P(w, 0.005, y - 0.15), f.P(w, 0.005, y + tall - 0.1), f.P(0.06, 0.005, y + tall), colour, f.N(0, 1, 0));
    b.m.quad(f.P(0.06, -0.005, y), f.P(w, -0.005, y - 0.15), f.P(w, -0.005, y + tall - 0.1), f.P(0.06, -0.005, y + tall), colour, f.N(0, -1, 0));
    frameBox(b.solid, f, -0.08, 0.08, -0.08, 0.08, -0.3, 3, WHITE);
    return [[f.P(0.1, 0.02, y), f.P(w - 0.04, 0.02, y)], [f.P(w - 0.04, -0.02, y), f.P(0.1, -0.02, y)]];
}

/** Half an oak barrel with flowers and dry grass. */
export function flowerBarrel(b: Yard, x: number, z: number, k: number) {
    const f = spot(b, x, z, k);
    lathe(b.m, f, 0, 0, [[0.3, 0], [0.38, 0.35], [0.34, 0.72], [0.3, 0.72], [0.3, 0.66]], OAK, 10);
    for (const y of [0.12, 0.52]) lathe(b.m, f, 0, 0, [[0.375, y], [0.385, y + 0.05]], HOOP, 10);
    lathe(b.m, f, 0, 0, [[0.31, 0.68], [0.005, 0.69]], EARTH, 10);
    leaves(b, f, 0, 0, 0.32, 0.32, 0.64, blooming(b) ? 0.32 : 0.14, blooming(b) ? LEAF : DRY, blooming(b) ? BLOOM[Math.abs(Math.round(k * 7)) % 3] : null);
    for (let i = 0; i < 5; i++) bar(b.m, f.P(0, 0, 0.66), f.P(Math.cos(i * 1.3) * 0.2, Math.sin(i * 1.3) * 0.2, 1.3 + 0.1 * (i % 3)), 0.008, DRY);
    frameBox(b.solid, f, -0.32, 0.32, -0.32, 0.32, -0.2, 0.75, OAK);
}

/** A square concrete planter. */
export function planter(b: Yard, x: number, z: number, angle: number, k: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -0.35, 0.35, -0.35, 0.35, -0.1, 0.55, CONCRETE);
    frameBox(b.m, f, -0.29, 0.29, -0.29, 0.29, 0.54, 0.56, EARTH);
    leaves(b, f, 0, 0, 0.3, 0.3, 0.52, blooming(b) ? 0.28 : 0.12, blooming(b) ? LEAF : DRY, blooming(b) ? BLOOM[k % 3] : null);
    frameBox(b.solid, f, -0.35, 0.35, -0.35, 0.35, -0.2, 0.6, CONCRETE);
}

/** A blue square sign on a post; returns its face for a letter or a mark. */
export function blueSign(b: Yard, x: number, z: number, angle: number): [V3, V3] {
    const f = spot(b, x, z, angle);
    bar(b.m, f.P(0, 0, -0.2), f.P(0, 0, 2.5), 0.03, GALV, 4);
    frameBox(b.m, f, -0.3, 0.3, 0.03, 0.05, 1.9, 2.5, BLUE);
    frameBox(b.solid, f, -0.04, 0.04, -0.04, 0.04, -0.2, 2.5, GALV);
    return [f.P(-0.28, 0.06, 1.92), f.P(0.28, 0.06, 1.92)];
}

/** A steel freight container, long side along u. */
export function freightContainer(b: Yard, x: number, z: number, angle: number, l: number, colour: Color) {
    const f = spot(b, x, z, angle), dark = colour.clone().multiplyScalar(0.8);
    frameBox(b.m, f, -l / 2, l / 2, -1.2, 1.2, 0.05, 2.6, colour);
    for (let u = -l / 2 + 0.2; u < l / 2 - 0.1; u += 0.4) for (const v of [-1.23, 1.2]) frameBox(b.m, f, u, u + 0.16, v, v + 0.03, 0.2, 2.5, dark);
    frameBox(b.solid, f, -l / 2, l / 2, -1.2, 1.2, -0.3, 2.6, colour);
}

/** A rack of timber and packs of goods, `l` long along u. */
export function timberRack(b: Yard, x: number, z: number, angle: number, l: number) {
    const f = spot(b, x, z, angle), n = Math.max(1, Math.round(l / 3));
    for (let i = 0; i <= n; i++) {
        const u = -l / 2 + (l * i) / n;
        for (const v of [-0.7, 0.7]) frameBox(b.m, f, u - 0.06, u + 0.06, v - 0.06, v + 0.06, -0.2, 3.6, GALV);
        for (const y of [0.2, 1.4, 2.6]) frameBox(b.m, f, u - 0.05, u + 0.05, -0.8, 0.8, y, y + 0.1, GALV);
    }
    for (let i = 0; i < n; i++) for (const [j, y] of [0.3, 1.5, 2.7].entries()) {
        const u = -l / 2 + (l * i) / n + 0.15, full = ((i * 5 + j * 3) % 4) + 1;
        frameBox(b.m, f, u, u + l / n - 0.3, -0.6, 0.6, y, y + 0.18 * full, (i + j) % 3 ? TIMBER : WHITE);
    }
    frameBox(b.m, f, -l / 2 - 0.3, l / 2 + 0.3, -1, 1, 3.6, 3.68, TIMBER);
    frameBox(b.solid, f, -l / 2, l / 2, -0.8, 0.8, -0.3, 3.6, GALV);
}

/** A mesh fence through points: posts, rails and a see-through sheet. */
export function meshFence(b: Yard, glass: MeshBuilder, pts: readonly (readonly [number, number])[], h = 2.2) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.8));
        for (let k = 0; k < n; k++) {
            const at = (t: number): [number, number, number] => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return [x, b.y(x, z), z]; };
            const p = at(k / n), q = at((k + 1) / n), up = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]], nrm: V3 = [z0 - z1, 0, x1 - x0];
            for (const v of k + 1 === n ? [p, q] : [p]) bar(b.m, up(v, -0.2), up(v, h), 0.035, GALV, 4);
            for (const y of [0.1, h - 0.03]) bar(b.m, up(p, y), up(q, y), 0.02, GALV);
            glass.quad(up(p, 0.1), up(q, 0.1), up(q, h), up(p, h), GALV, nrm);
            b.solid.quad(up(p, -0.2), up(q, -0.2), up(q, h), up(p, h), GALV, nrm);
        }
    }
}

/** A concrete wall from a to b, its top going from ya to yb over the ground. */
export function rampWall(b: Yard, a: readonly [number, number], c: readonly [number, number], ya: number, yb: number) {
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz), nx = (-dz / L) * 0.12, nz = (dx / L) * 0.12;
    const g0 = b.y(...(a as [number, number])), g1 = b.y(...(c as [number, number]));
    for (const m of [b.m, b.solid]) {
        for (const s of [-1, 1]) m.quad([a[0] + nx * s, g0 - 0.5, a[1] + nz * s], [c[0] + nx * s, g1 - 0.5, c[1] + nz * s], [c[0] + nx * s, g1 + yb, c[1] + nz * s], [a[0] + nx * s, g0 + ya, a[1] + nz * s], CONCRETE, [nx * s, 0, nz * s]);
        m.quad([a[0] - nx, g0 + ya, a[1] - nz], [c[0] - nx, g1 + yb, c[1] - nz], [c[0] + nx, g1 + yb, c[1] + nz], [a[0] + nx, g0 + ya, a[1] + nz], CONCRETE, [0, 1, 0]);
    }
}
