// The lamps' posts by where they stand: a low one with its lamp on top along the foot and cycle paths, a slim one with a straight arm
// along the villa streets, a taller one whose arm bends out over the bigger roads. The arm's shape is the model's and the birds' that sit on it; where its lamp is, the light's.
import type { BufferGeometry } from 'three';
import { Geo, hsl, type V3 } from '../nature/geo.ts';

export type Post = {
    /** how far out the arm goes, and how thick it is (m) */
    out: number; r: number;
    /** the arm's middle over the pole's top, `t` (0..1) of the way out */
    at: (t: number) => number;
    /** its light: so far out, and over the pole's top */
    light: { out: number; up: number };
};
const STREET: Post = { out: 1.6, r: 0.04, at: (t) => Math.sin(t * Math.PI * 0.5) * 0.45 - t * t * 0.15, light: { out: 1.75, up: 0.15 } };
/** (its lamp is the outer half of the arm, as high) */
const VILLA: Post = { out: 1.2, r: 0.035, at: (t) => 0.02 + 0.07 * t, light: { out: 0.9, up: -0.02 } };
/** (no arm: nobody sits on it) */
const PATH: Post = { out: 0, r: 0, at: () => 0, light: { out: 0, up: 0.2 } };
/** So high is a lamp by a path (m; pathLamps.ts). */
export const PATH_H = 4;
/** So high at most a lamp on a villa street is (m): the pipeline's are 6 there, 8 along the bigger roads. */
const LOW = 6.5;
export const postOf = (h: number): Post => (h <= PATH_H ? PATH : h <= LOW ? VILLA : STREET);

const GALV = hsl(0.58, 0.05, 0.62), HEAD = hsl(0.58, 0.05, 0.5), DARK = hsl(0.6, 0.06, 0.24), HATCH = hsl(0.58, 0.05, 0.5), SHINE = hsl(0, 0, 1);

/** A whole lamp `h` high, its arm towards +z, and the glass that glows; `foot`: goes on down into the ground. */
export function lampModel(h: number, foot: boolean): { post: BufferGeometry; glass: BufferGeometry } {
    if (h <= PATH_H) return pathLamp(h);
    const p = postOf(h), g = new Geo(), glass = new Geo(), villa = p === VILLA, n = villa ? 1 : 6, thick = villa ? 0.062 : 0.09;
    g.tube([0, foot ? -0.3 : 0, 0], [0, h, 0], thick, thick * 0.6, 8, GALV);
    // the hatch to its cables, on the side away from the street
    if (foot) g.box([-0.04, 0.55, -thick - 0.004], [0.04, 0.9, -thick * 0.7], HATCH);
    let prev: V3 = [0, h - 0.02, 0];
    const reach = villa ? 0.62 : p.out;
    for (let i = 1; i <= n; i++) {
        const z = (reach * i) / n, q: V3 = [0, h + p.at(z / p.out), z];
        g.tube(prev, q, p.r, p.r * 0.87, 6, GALV);
        prev = q;
    }
    if (villa) {
        // a flat lamp, thicker where it holds on to the arm
        const top = h + p.at(0.8) + p.r;
        g.box([-0.07, top - 0.09, 0.5], [0.07, top, 0.72], DARK);
        g.box([-0.13, top - 0.06, 0.66], [0.13, top, p.out], DARK);
        glass.box([-0.1, top - 0.08, 0.72], [0.1, top - 0.055, p.out - 0.05], SHINE);
    } else {
        const [, y, z] = prev;
        g.box([-0.16, y - 0.09, z - 0.15], [0.16, y + 0.03, z + 0.5], HEAD);
        glass.box([-0.13, y - 0.13, z - 0.08], [0.13, y - 0.06, z + 0.45], SHINE);
    }
    return { post: g.geometry(), glass: glass.geometry() };
}

/** A slim dark post, on it a lantern of milky glass under a wide lid. */
function pathLamp(h: number): { post: BufferGeometry; glass: BufferGeometry } {
    const g = new Geo(), glass = new Geo();
    g.tube([0, -0.3, 0], [0, h, 0], 0.05, 0.04, 8, DARK);
    g.tube([0, 0, 0], [0, 0.7, 0], 0.065, 0.065, 8, DARK);
    g.tube([0, h - 0.06, 0], [0, h + 0.06, 0], 0.045, 0.13, 10, DARK);
    glass.tube([0, h + 0.05, 0], [0, h + 0.36, 0], 0.115, 0.15, 10, SHINE);
    // the lid, from below too
    g.tube([0, h + 0.36, 0], [0, h + 0.48, 0], 0.3, 0.04, 12, DARK);
    g.fan(Array.from({ length: 12 }, (_, i): V3 => [Math.cos((i / 6) * Math.PI) * 0.3, h + 0.36, Math.sin((i / 6) * Math.PI) * 0.3]), [0, -1, 0], DARK);
    g.tube([0, h + 0.48, 0], [0, h + 0.5, 0], 0.04, 0.002, 6, DARK);
    return { post: g.geometry(), glass: glass.geometry() };
}
