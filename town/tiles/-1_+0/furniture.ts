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
