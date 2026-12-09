// The event billboard's trailer, in the town's low-poly style: a white single-axle trailer with a
// big landscape LED screen raised on a scissor lift, its drawbar and jockey wheel, stabiliser legs,
// a small open equipment trailer with its lid up, and two speakers on tripod stands. Our own plain
// geometry, vertex-coloured, built once in the local frame of place.ts (the screen faces -z). The
// screen's picture is a separate plane (Billboard.tsx); `faceZ` says where it goes.
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { SCREEN, SOLIDS, type Box } from './place.ts';

const WHITE = new Color('#eef0ef'), SHELL = new Color('#dfe3e3'), GREY = new Color('#aeb4b9'), STEEL = new Color('#7d848b');
const DARK = new Color('#3b3f45'), TYRE = new Color('#1d1f22'), RIM = new Color('#c3c8cc'), BEZEL = new Color('#101214');
const ALU = new Color('#b9bfc4'), RACK = new Color('#25272b'), SPEAKER = new Color('#17181a'), GRILLE = new Color('#3a3c40');
const LAMP_R = new Color('#d23a2e'), LAMP_A = new Color('#f0a030'), LED_G = new Color('#5ee07a'), LED_B = new Color('#4aa8ff');

/** A frame to draw in: a point in it -> the trailer's local frame (turned by `turn` about y, then moved). */
type Frame = { x: number; y: number; z: number; turn: number };
const ID: Frame = { x: 0, y: 0, z: 0, turn: 0 };
const at = (f: Frame, x: number, y: number, z: number): V3 => {
    const c = Math.cos(f.turn), s = Math.sin(f.turn);
    return [f.x + x * c + z * s, f.y + y, f.z - x * s + z * c];
};
const dir = (f: Frame, x: number, y: number, z: number): V3 => {
    const c = Math.cos(f.turn), s = Math.sin(f.turn);
    return [x * c + z * s, y, -x * s + z * c];
};

/** An axis-aligned box (in frame f) from its centre and half sizes; `skip` leaves faces out ('y-' = bottom...). */
function box(m: MeshBuilder, f: Frame, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, c: Color, skip = '') {
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    const P = (x: number, y: number, z: number) => at(f, x, y, z);
    if (!skip.includes('z+')) m.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c, dir(f, 0, 0, 1));
    if (!skip.includes('z-')) m.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c, dir(f, 0, 0, -1));
    if (!skip.includes('x-')) m.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c, dir(f, -1, 0, 0));
    if (!skip.includes('x+')) m.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c, dir(f, 1, 0, 0));
    if (!skip.includes('y+')) m.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), c, [0, 1, 0]);
    if (!skip.includes('y-')) m.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), c, [0, -1, 0]);
}

/** A square bar of side `w` from a to b (frame f), its sides square to the world's up where it can. */
function bar(m: MeshBuilder, f: Frame, a: V3, b: V3, w: number, c: Color) {
    const A = at(f, ...a), B = at(f, ...b);
    const d: V3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const L = Math.hypot(...d) || 1;
    const u: V3 = [d[0] / L, d[1] / L, d[2] / L];
    // a side vector: across the bar and level (or along x for an upright bar)
    let sx = -u[2], sz = u[0];
    const sl = Math.hypot(sx, sz);
    if (sl < 1e-6) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
    const s: V3 = [sx * w / 2, 0, sz * w / 2];
    // t = u × s, scaled to w/2
    let t: V3 = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    const tl = Math.hypot(...t) || 1;
    t = [t[0] / tl * w / 2, t[1] / tl * w / 2, t[2] / tl * w / 2];
    const corner = (p: V3, i: number, j: number): V3 => [p[0] + s[0] * i + t[0] * j, p[1] + s[1] * i + t[1] * j, p[2] + s[2] * i + t[2] * j];
    const sides: [number, number, number, number][] = [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]];
    for (const [i0, j0, i1, j1] of sides) {
        const n: V3 = [s[0] * (i0 + i1) + t[0] * (j0 + j1), s[1] * (i0 + i1) + t[1] * (j0 + j1), s[2] * (i0 + i1) + t[2] * (j0 + j1)];
        m.quad(corner(A, i0, j0), corner(B, i0, j0), corner(B, i1, j1), corner(A, i1, j1), c, n);
    }
}

/** A wheel: an n-sided prism about z (frame f), centre (x, y, z), radius r, width w, with a hub. */
function wheel(m: MeshBuilder, f: Frame, x: number, y: number, z: number, r: number, w: number) {
    const n = 12;
    const pt = (i: number, rr: number, zz: number): V3 => at(f, x + Math.cos((i / n) * Math.PI * 2) * rr, y + Math.sin((i / n) * Math.PI * 2) * rr, zz);
    for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n * Math.PI * 2;
        m.quad(pt(i, r, z - w / 2), pt(i + 1, r, z - w / 2), pt(i + 1, r, z + w / 2), pt(i, r, z + w / 2), TYRE, dir(f, Math.cos(a), Math.sin(a), 0));
        for (const side of [-1, 1]) {
            const zz = z + side * w / 2;
            m.tri(at(f, x, y, zz), pt(i, r, zz), pt(i + 1, r, zz), TYRE, dir(f, 0, 0, side));
            m.tri(at(f, x, y, zz + side * 0.005), pt(i, r * 0.55, zz + side * 0.005), pt(i + 1, r * 0.55, zz + side * 0.005), RIM, dir(f, 0, 0, side));
        }
    }
}

/** A speaker on a tripod stand at (x, z), facing -z. */
function speaker(m: MeshBuilder, x: number, z: number) {
    const f: Frame = { x, y: 0, z, turn: 0 };
    bar(m, f, [0, 0.25, 0], [0, 1.2, 0], 0.05, DARK);
    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        bar(m, f, [0, 0.5, 0], [Math.cos(a) * 0.45, 0.02, Math.sin(a) * 0.45], 0.035, DARK);
    }
    box(m, f, 0, 1.47, 0, 0.23, 0.33, 0.19, SPEAKER);
    box(m, f, 0, 1.47, -0.195, 0.19, 0.28, 0.006, GRILLE, 'z+');
}

/** The trailer, the equipment trailer and the speakers, as one vertex-coloured mesh builder. */
export function buildTrailer(): MeshBuilder {
    const m = new MeshBuilder();
    const f = ID;
    // ---- the LED trailer: a white tub on a dark chassis, one axle with mudguards
    box(m, f, 0, 0.5, 0, 3.0, 0.08, 0.85, DARK);                         // chassis
    box(m, f, 0, 0.95, 0, 3.2, 0.38, 1.1, WHITE);                        // body
    box(m, f, 0, 1.38, 0, 3.08, 0.05, 0.98, SHELL);                      // the rim of the top
    box(m, f, -3.05, 1.02, 0, 0.2, 0.3, 1.0, SHELL);                     // rounded nose, front
    for (const s of [-1, 1]) {
        box(m, f, 0, 0.7, s * 1.13, 0.62, 0.06, 0.06, SHELL);           // mudguard edges
        wheel(m, f, 0, 0.37, s * 0.98, 0.37, 0.22);
        box(m, f, 3.19, 0.82, s * 0.85, 0.02, 0.06, 0.1, LAMP_R);        // tail lamps
        box(m, f, -3.24, 0.82, s * 0.85, 0.02, 0.05, 0.08, LAMP_A);
        // a stripe and the dark windows of the tub along each side
        box(m, f, 0.2, 1.17, s * 1.105, 2.6, 0.02, 0.006, GREY, s > 0 ? 'z-' : 'z+');
        box(m, f, -1.9, 1.05, s * 1.105, 0.55, 0.08, 0.006, DARK, s > 0 ? 'z-' : 'z+');
        box(m, f, 1.9, 1.05, s * 1.105, 0.55, 0.08, 0.006, DARK, s > 0 ? 'z-' : 'z+');
    }
    // stabiliser legs at the corners
    for (const [x, z] of [[-2.7, -1.0], [-2.7, 1.0], [2.7, -1.0], [2.7, 1.0]]) {
        bar(m, f, [x, 0.6, z * 1.18], [x, 0.04, z * 1.18], 0.08, STEEL);
        box(m, f, x, 0.02, z * 1.18, 0.14, 0.02, 0.14, STEEL);
    }
    // drawbar: an A-frame to the coupling, and the jockey wheel
    bar(m, f, [-3.15, 0.55, -0.45], [-4.45, 0.5, 0], 0.09, DARK);
    bar(m, f, [-3.15, 0.55, 0.45], [-4.45, 0.5, 0], 0.09, DARK);
    box(m, f, -4.5, 0.5, 0, 0.1, 0.07, 0.07, STEEL);
    bar(m, f, [-4.0, 0.75, 0.12], [-4.0, 0.12, 0.12], 0.07, STEEL);
    wheel(m, f, -4.0, 0.09, 0.12, 0.09, 0.06);
    // ---- the scissor lift and the screen's mast
    for (const z of [-0.36, 0.36]) {
        bar(m, f, [-0.95, 1.42, z], [0.95, SCREEN.bottom - 0.05, z], 0.1, GREY);
        bar(m, f, [0.95, 1.42, z], [-0.95, SCREEN.bottom - 0.05, z], 0.1, GREY);
    }
    bar(m, f, [0, 1.42, 0], [0, SCREEN.bottom, 0], 0.16, STEEL);
    box(m, f, 0, SCREEN.bottom - 0.04, 0, 1.1, 0.04, 0.42, STEEL);       // the frame under the screen
    // ---- the screen: a white cabinet with a black bezel round the LED face
    const sy = SCREEN.bottom + SCREEN.h / 2, hd = SCREEN.depth / 2;
    box(m, f, 0, sy, 0, SCREEN.w / 2 + 0.12, SCREEN.h / 2 + 0.12, hd, WHITE);
    box(m, f, 0, sy, -hd - 0.004, SCREEN.w / 2 + 0.03, SCREEN.h / 2 + 0.03, 0.004, BEZEL, 'z+');
    box(m, f, 0, sy, hd + 0.004, SCREEN.w / 2 - 0.2, SCREEN.h / 2 - 0.2, 0.004, SHELL, 'z-');   // the back panel
    box(m, f, 0, sy + SCREEN.h / 2 + 0.16, 0, 0.6, 0.04, 0.1, SHELL);   // lifting eye on top
    // ---- the equipment trailer by the drawbar, lid up, the racks inside
    const SOLID = SOLIDS[4] as Box;
    const e: Frame = { x: SOLID.x, y: 0, z: SOLID.z, turn: SOLID.turn ?? 0 };
    box(m, e, 0, 0.32, 0, 0.98, 0.05, 0.66, DARK);                       // floor
    for (const s of [-1, 1]) {
        box(m, e, 0, 0.72, s * 0.66, 1.0, 0.36, 0.03, ALU);              // the sides
        box(m, e, s * 0.98, 0.72, 0, 0.03, 0.36, 0.63, ALU);
        wheel(m, e, 0, 0.27, s * 0.76, 0.27, 0.16);
    }
    box(m, e, -0.1, 0.72, 0, 0.62, 0.36, 0.4, RACK, 'y-');               // racks
    for (let i = 0; i < 4; i++) {
        box(m, e, -0.1, 0.5 + i * 0.13, -0.405, 0.56, 0.035, 0.004, GRILLE, 'z+');
        box(m, e, 0.36, 0.5 + i * 0.13, -0.41, 0.025, 0.012, 0.003, i % 2 ? LED_B : LED_G, 'z+');
    }
    bar(m, e, [-1.0, 0.4, 0], [-1.6, 0.35, 0], 0.07, DARK);               // its own drawbar
    // the lid: hinged along the back (+z) edge, open to about 70 degrees
    const lid = 1.32, open = 1.22;
    const hz = 0.66, hy = 1.08;
    const lf: Frame = { x: e.x, y: 0, z: e.z, turn: e.turn };
    const lidPts = (x: number, t: number): V3 => [x, hy + Math.sin(open) * lid * t, hz - Math.cos(open) * lid * t];
    m.quad(at(lf, ...lidPts(-1.02, 0)), at(lf, ...lidPts(1.02, 0)), at(lf, ...lidPts(1.02, 1)), at(lf, ...lidPts(-1.02, 1)), WHITE, dir(lf, 0, Math.cos(open), Math.sin(open)));
    m.quad(at(lf, ...lidPts(1.02, 0)), at(lf, ...lidPts(-1.02, 0)), at(lf, ...lidPts(-1.02, 1)), at(lf, ...lidPts(1.02, 1)), SHELL, dir(lf, 0, -Math.cos(open), -Math.sin(open)));
    // ---- speakers on stands at the screen's front corners
    for (const s of [SOLIDS[5], SOLIDS[6]]) speaker(m, s.x, s.z);
    return m;
}

/** The solids (place.ts) as one trimesh of boxes, in the local frame: the collider. */
export function trailerCollider(): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder();
    const c = new Color();
    for (const b of SOLIDS) box(m, { x: b.x, y: 0, z: b.z, turn: b.turn ?? 0 }, 0, b.y, 0, b.hx, b.hy, b.hz, c);
    return m.trimesh();
}

/** Where the screen's picture goes: centre height and z of the LED face (it faces -z). */
export const FACE = { y: SCREEN.bottom + SCREEN.h / 2, z: -SCREEN.depth / 2 - 0.01 };
