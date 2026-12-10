// The pieces of street furniture tile -1_+0 puts out (placed in tile.tsx): plain geometry at world
// coordinates, added to one MeshBuilder; the solid ones also as boxes to a second one, for physics.
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, frameBox, type V3 } from '@elmhood/town-kit';

const CONCRETE = new Color('#a5a29b'), SEAT = new Color('#7d7362'), YELLOW = new Color('#f4e01c'), YELLOW_DARK = new Color('#d8c513');
const WHITE = new Color('#f5f5f2'), INK = new Color('#2a2b2d'), STEEL = new Color('#8f9497'), GREEN = new Color('#5d7d45'), FLOWER = new Color('#e9e7df');

export type Build = { m: MeshBuilder; solid: MeshBuilder; heightAt: (x: number, z: number) => number };

/** A frame standing on the ground at (x, z): u along `angle` (radians from east towards south). */
export const spot = (b: Build, x: number, z: number, angle: number) => new LocalFrame(x, z, angle, b.heightAt(x, z));

/**
 * The museum's giant yellow mantel clock: a round head on a waisted body, about as deep as a
 * wardrobe, a white dial on both sides. The dial faces v. Returns its hands (clockHands).
 */
export function giantClock(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m, D = 0.55, R = 0.92, HY = 2.55;
    // the outline (u, y), anticlockwise from the bottom right
    const out: [number, number][] = [[1.12, 0.02], [0.98, 0.7], [0.82, 1.3], [0.72, 1.75]];
    for (let i = 0; i <= 20; i++) {
        const t = -0.88 + (i / 20) * (Math.PI + 1.76);
        out.push([Math.cos(t) * R, HY + Math.sin(t) * R]);
    }
    for (const [u, y] of [[0.72, 1.75], [0.82, 1.3], [0.98, 0.7], [1.12, 0.02]]) out.push([-u, y]);
    const n = out.length;
    for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) {
            const a = out[i], c = out[(i + 1) % n];
            m.tri(f.P(0, s * D, 2.0), f.P(a[0], s * D, a[1]), f.P(c[0], s * D, c[1]), YELLOW, f.N(0, s, 0));
        }
        // the dial, its marks and hands
        const d = (r: number, t: number, o = 0.02): V3 => f.P(Math.sin(t) * r * s, s * (D + o), HY + Math.cos(t) * r);
        for (let i = 0; i < 24; i++) m.tri(f.P(0, s * (D + 0.02), HY), d(0.62, (i / 12) * Math.PI), d(0.62, ((i + 1) / 12) * Math.PI), WHITE, f.N(0, s, 0));
        const bar = (t: number, r0: number, r1: number, w: number) => {
            const px = Math.cos(t) * w * s, py = -Math.sin(t) * w;
            const q = (r: number, k: number): V3 => f.P(Math.sin(t) * r * s + px * k, s * (D + 0.035), HY + Math.cos(t) * r + py * k);
            m.quad(q(r0, -1), q(r0, 1), q(r1, 1), q(r1, -1), INK, f.N(0, s, 0));
        };
        for (let i = 0; i < 12; i++) bar((i / 6) * Math.PI, 0.52, 0.58, 0.012);
    }
    for (let i = 0; i < n; i++) {
        const a = out[i], c = out[(i + 1) % n];
        m.quad(f.P(a[0], -D, a[1]), f.P(c[0], -D, c[1]), f.P(c[0], D, c[1]), f.P(a[0], D, a[1]), YELLOW_DARK, f.N(c[1] - a[1], 0, a[0] - c[0]));
    }
    frameBox(b.solid, f, -1, 1, -D, D, -0.2, 3.4, YELLOW);
    return clockHands(f, D + 0.04, HY);
}

/** The hands of a clock with a dial on both faces, `out` from its middle at height y: set(hour) turns them. */
function clockHands(f: LocalFrame, out: number, y: number) {
    const mat = new MeshStandardMaterial({ color: INK }), root = new Group();
    const geos = [new BoxGeometry(0.05, 0.4, 0.02).translate(0, 0.14, 0), new BoxGeometry(0.036, 0.58, 0.02).translate(0, 0.21, 0)];
    const hands: Mesh[][] = [[], []];
    for (const s of [1, -1]) {
        const face = new Group();
        face.position.set(...f.P(0, s * out, y));
        face.rotation.y = -f.angle + (s < 0 ? Math.PI : 0);
        geos.forEach((g, i) => { const h = new Mesh(g, mat); hands[i].push(h); face.add(h); });
        root.add(face);
    }
    return {
        root,
        set(hour: number) {
            for (const h of hands[0]) h.rotation.z = -(hour / 12) * Math.PI * 2;
            for (const h of hands[1]) h.rotation.z = -(hour % 1) * Math.PI * 2;
        },
        dispose() { for (const g of geos) g.dispose(); mat.dispose(); },
    };
}

/** A concrete Klippan sofa facing -v, 1.8 m wide: thick arms and back, a worn seat. */
export function concreteSofa(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m;
    frameBox(m, f, -0.9, -0.7, -0.45, 0.45, 0.08, 0.66, CONCRETE);
    frameBox(m, f, 0.7, 0.9, -0.45, 0.45, 0.08, 0.66, CONCRETE);
    frameBox(m, f, -0.7, 0.7, 0.3, 0.45, 0.08, 0.66, CONCRETE);
    frameBox(m, f, -0.7, 0.7, -0.42, 0.3, 0.14, 0.42, SEAT);
    frameBox(m, f, -0.7, 0.7, 0.14, 0.3, 0.42, 0.62, SEAT);
    for (const u of [-0.8, 0.8]) for (const v of [-0.38, 0.38]) frameBox(m, f, u - 0.04, u + 0.04, v - 0.04, v + 0.04, -0.1, 0.08, STEEL);
    frameBox(b.solid, f, -0.9, 0.9, -0.45, 0.45, -0.2, 0.42, CONCRETE);
    frameBox(b.solid, f, -0.9, 0.9, 0.2, 0.45, 0.42, 0.66, CONCRETE);
}

/** A square concrete tub with a mound of green and (in the warm half of the year) pale flowers. */
export function flowerTub(b: Build, x: number, z: number, angle: number, flowers: boolean, s = 0.95, colour = CONCRETE) {
    const f = spot(b, x, z, angle), m = b.m, h = s / 2, t = 0.72;
    frameBox(m, f, -h, h, -h, h, -0.1, t, colour);
    const ring = (r: number, y: number) => Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2, k = r * (1 + 0.14 * Math.sin(i * 5.3 + x));
        return f.P(Math.cos(a) * k, Math.sin(a) * k, y + 0.05 * Math.sin(i * 3.7 + z));
    });
    const lo = ring(h * 1.05, t + 0.02), hi = ring(h * 0.6, t + 0.34), top = f.P(0, 0, t + 0.44);
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8, a = ((i + 0.5) / 8) * Math.PI * 2, nn = f.N(Math.cos(a), Math.sin(a), 0.8);
        m.quad(lo[i], lo[j], hi[j], hi[i], flowers && i % 2 ? FLOWER : GREEN, nn);
        m.tri(hi[i], hi[j], top, flowers && i % 3 === 0 ? FLOWER : GREEN, [0, 1, 0]);
    }
    frameBox(b.solid, f, -h, h, -h, h, -0.2, t, colour);
}

/** A thin post with two arms for a hanging banner along +u; returns the frame so a sign can hang there. */
export function bannerPost(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle), m = b.m;
    frameBox(m, f, -0.05, 0.05, -0.05, 0.05, -0.1, 5.2, STEEL);
    for (const y of [3.1, 4.95]) frameBox(m, f, 0, 0.85, -0.02, 0.02, y, y + 0.04, STEEL);
    frameBox(b.solid, f, -0.06, 0.06, -0.06, 0.06, -0.1, 3, STEEL);
    return f;
}

/** A plain standing sign board, `w` × `h` metres, facing ±v. */
export function standSign(b: Build, x: number, z: number, angle: number, w: number, h: number) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -w / 2, w / 2, -0.06, 0.06, 0.02, h, YELLOW);
    frameBox(b.m, f, -w / 2, w / 2, -0.25, 0.25, -0.1, 0.04, INK);
    frameBox(b.solid, f, -w / 2, w / 2, -0.1, 0.1, -0.1, h, YELLOW);
    return f;
}

/** A thin box between two points in space, for tubes and bars. */
function tube(m: MeshBuilder, a: V3, b: V3, r: number, col: Color) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1;
    // two directions across it
    const h = Math.hypot(d[0], d[2]);
    const p: V3 = h > 1e-4 ? [-d[2] / h, 0, d[0] / h] : [1, 0, 0];
    const q: V3 = [(d[1] * p[2] - d[2] * p[1]) / L, (d[2] * p[0] - d[0] * p[2]) / L, (d[0] * p[1] - d[1] * p[0]) / L];
    const c = (e: V3, s: number, t: number): V3 => [e[0] + (p[0] * s + q[0] * t) * r, e[1] + (p[1] * s + q[1] * t) * r, e[2] + (p[2] * s + q[2] * t) * r];
    for (const [s0, t0, s1, t1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) {
        const n: V3 = [p[0] * (s0 + s1) + q[0] * (t0 + t1), p[1] * (s0 + s1) + q[1] * (t0 + t1), p[2] * (s0 + s1) + q[2] * (t0 + t1)];
        m.quad(c(a, s0, t0), c(a, s1, t1), c(b, s1, t1), c(b, s0, t0), col, n);
    }
}

const TYRE = new Color('#1c1c1d'), CHROME = new Color('#b9bdc0'), SADDLE = new Color('#2b2522');

/** A parked bicycle in frame f: wheels along u, centred at (u, v), leaning a little. */
export function bicycle(m: MeshBuilder, f: LocalFrame, u: number, v: number, col: Color, lean = 0.06) {
    const P = (du: number, y: number, dv = 0) => f.P(u + du, v + dv + y * lean, y);
    const R = 0.33;
    for (const w of [-0.52, 0.52]) {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
            tube(m, P(w + Math.cos(a) * R, R + Math.sin(a) * R), P(w + Math.cos(b) * R, R + Math.sin(b) * R), 0.018, TYRE);
        }
    }
    for (const [a, b] of [[[-0.52, R], [-0.12, 0.3]], [[-0.12, 0.3], [-0.22, 0.82]], [[-0.22, 0.82], [-0.52, R]], [[-0.12, 0.3], [0.36, 0.78]], [[-0.2, 0.72], [0.36, 0.78]], [[0.36, 0.95], [0.52, R]]] as const)
        tube(m, P(a[0], a[1]), P(b[0], b[1]), 0.018, col);
    tube(m, P(0.34, 1.0, -0.27), P(0.34, 1.0, 0.27), 0.014, CHROME);
    const [sx, sy, sz] = P(-0.24, 0.88);
    frameBox(m, new LocalFrame(sx, sz, f.angle, sy), -0.13, 0.1, -0.07, 0.07, -0.02, 0.03, SADDLE);
}

/** A bike rack along u: `n` places `gap` apart, with a bike in those `taken` says. */
export function bikeRack(b: Build, x: number, z: number, angle: number, n: number, taken: (i: number) => Color | null, gap = 0.62) {
    const f = spot(b, x, z, angle), L = (n - 1) * gap;
    for (const v of [-0.3, 0.3]) frameBox(b.m, f, -L / 2 - 0.2, L / 2 + 0.2, v - 0.02, v + 0.02, 0.04, 0.08, STEEL);
    for (let i = 0; i < n; i++) {
        const u = -L / 2 + i * gap, [px, , pz] = f.P(u, 0, 0);
        tube(b.m, f.P(u, -0.3, 0.08), f.P(u, 0.05, 0.5), 0.014, STEEL);
        tube(b.m, f.P(u, 0.05, 0.5), f.P(u, 0.3, 0.08), 0.014, STEEL);
        const c = taken(i);
        if (c) bicycle(b.m, new LocalFrame(px, pz, angle + Math.PI / 2, b.heightAt(px, pz) + 0.02), 0, 0.12, c, i % 2 ? 0.06 : -0.06);
    }
    frameBox(b.solid, f, -L / 2 - 0.2, L / 2 + 0.2, -0.6, 0.6, -0.2, 0.75, STEEL);
}

/** A low steel hoop rail along u, `w` wide. */
export function hoopRail(b: Build, x: number, z: number, angle: number, w: number) {
    const f = spot(b, x, z, angle);
    for (const s of [-1, 1]) tube(b.m, f.P((s * w) / 2, 0, -0.1), f.P((s * w) / 2, 0, 0.95), 0.03, STEEL);
    for (const y of [0.5, 0.95]) tube(b.m, f.P(-w / 2, 0, y), f.P(w / 2, 0, y), 0.03, STEEL);
    frameBox(b.solid, f, -w / 2, w / 2, -0.05, 0.05, -0.2, 0.98, STEEL);
}

const BOLLARD = new Color('#1e1f21'), BLUE = new Color('#2b62a8'), REFLEX = new Color('#f0c419');

/** A black road bollard with a blue and yellow reflector. */
export function bollard(b: Build, x: number, z: number) {
    const f = spot(b, x, z, 0.2);
    frameBox(b.m, f, -0.08, 0.08, -0.08, 0.08, -0.1, 0.9, BOLLARD);
    frameBox(b.m, f, -0.085, 0.085, -0.085, 0.085, 0.5, 0.62, BLUE);
    frameBox(b.m, f, -0.085, 0.085, -0.085, 0.085, 0.62, 0.74, REFLEX);
    frameBox(b.solid, f, -0.1, 0.1, -0.1, 0.1, -0.2, 0.95, BOLLARD);
}

/** A black finger post: returns one frame per blade (u along it, outwards from the post). */
export function fingerPost(b: Build, x: number, z: number, blades: readonly number[]) {
    const f = spot(b, x, z, 0);
    frameBox(b.m, f, -0.05, 0.05, -0.05, 0.05, -0.1, 3.3, BOLLARD);
    frameBox(b.m, f, -0.09, 0.09, -0.09, 0.09, 3.3, 3.42, BOLLARD);
    frameBox(b.solid, f, -0.08, 0.08, -0.08, 0.08, -0.1, 2.5, BOLLARD);
    return blades.map((a, i) => {
        const g = new LocalFrame(x, z, a, b.heightAt(x, z) + 2.95 - i * 0.24);
        frameBox(b.m, g, 0.05, 1.15, -0.02, 0.02, 0, 0.19, BOLLARD);
        return g;
    });
}

/** A clipped hedge through world points, `w` wide and `h` high, its leaves in two shades. */
export function hedge(b: Build, pts: readonly (readonly [number, number])[], w: number, h: number, dark: Color, light: Color) {
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.7));
        const angle = Math.atan2(bz - az, bx - ax), s = L / n / 2;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n, f = spot(b, ax + (bx - ax) * t, az + (bz - az) * t, angle);
            const bump = 0.025 * Math.sin(i * 2.7 + ax), top = h + bump, hw = w / 2 + bump * 0.5, c = (i * 7 + k) % 5 < 2 ? light : dark;
            for (const v of [-1, 1]) {
                b.m.quad(f.P(-s, v * hw, -0.15), f.P(s, v * hw, -0.15), f.P(s, v * hw, top - 0.15), f.P(-s, v * hw, top - 0.15), c, f.N(0, v, 0));
                b.m.quad(f.P(-s, v * hw, top - 0.15), f.P(s, v * hw, top - 0.15), f.P(s, v * (hw - 0.12), top), f.P(-s, v * (hw - 0.12), top), light, f.N(0, v * 0.7, 0.7));
            }
            b.m.quad(f.P(-s, -hw + 0.12, top), f.P(s, -hw + 0.12, top), f.P(s, hw - 0.12, top), f.P(-s, hw - 0.12, top), light, [0, 1, 0]);
            for (const e of [-1, 1]) if (e < 0 ? i === 0 : i === n - 1) b.m.quad(f.P(e * s, -hw, -0.15), f.P(e * s, hw, -0.15), f.P(e * s, hw - 0.12, top), f.P(e * s, -hw + 0.12, top), dark, f.N(e, 0, 0));
        }
        const f = spot(b, (ax + bx) / 2, (az + bz) / 2, angle);
        frameBox(b.solid, f, -L / 2, L / 2, -w / 2, w / 2, -1, h, dark);
    }
}

/** A bare white flagpole. */
export function flagpole(b: Build, x: number, z: number, h = 9) {
    const f = spot(b, x, z, 0.3);
    for (let i = 0; i < 3; i++) frameBox(b.m, f, -0.06 + i * 0.012, 0.06 - i * 0.012, -0.06 + i * 0.012, 0.06 - i * 0.012, (i * h) / 3 - 0.1, ((i + 1) * h) / 3, WHITE);
    frameBox(b.m, f, -0.07, 0.07, -0.07, 0.07, h, h + 0.12, STEEL);
    frameBox(b.solid, f, -0.07, 0.07, -0.07, 0.07, -0.1, 3, WHITE);
}

/** A square planter box for a small tree. */
export function treeBox(b: Build, x: number, z: number, angle: number, s: number, h: number, colour: Color) {
    const f = spot(b, x, z, angle);
    frameBox(b.m, f, -s / 2, s / 2, -s / 2, s / 2, -0.1, h, colour);
    frameBox(b.m, f, -s / 2 + 0.06, s / 2 - 0.06, -s / 2 + 0.06, s / 2 - 0.06, h, h + 0.02, SEAT);
    frameBox(b.solid, f, -s / 2, s / 2, -s / 2, s / 2, -0.2, h, colour);
}

/** A folding yellow pavement sign, its two boards meeting at the top. */
export function pavementSign(b: Build, x: number, z: number, angle: number) {
    const f = spot(b, x, z, angle);
    for (const s of [-1, 1]) for (const k of [1, -1]) b.m.quad(f.P(-0.32, s * 0.3, 0.02), f.P(0.32, s * 0.3, 0.02), f.P(0.32, 0, 1.15), f.P(-0.32, 0, 1.15), YELLOW, f.N(0, s * k, 0.25 * k));
    frameBox(b.solid, f, -0.32, 0.32, -0.25, 0.25, -0.1, 1.1, YELLOW);
}
