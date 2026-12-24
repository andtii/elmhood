// What grows in the lawns near the camera (lawnPlan.ts says where): tufts the mower left, daisies from April, dandelions yellow in May and grey a while in
// June, clover from June. Solid triangles of the grass' material (grassMaterial.ts), a patch of each made once; gone in snow.
import { Color, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { LITE } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { dayOfYear } from '../../sky/season.ts';
import { groundColourAt } from '../light/tileColour.ts';
import { Blades } from './blades.ts';
import { grassMaterial } from './grassMaterial.ts';
import { LAWN_EACH, LAWN_KINDS, LAWN_PATCH, lawnLook } from './lawnPlan.ts';
import { rng } from './rand.ts';
import { scatter, type Lying } from './scatter.ts';
import type { PutStand } from './undergrowth.ts';

/** How far (m) from the camera it stands, sinking over the last metres. */
const REACH = LITE ? 18 : 26, GROWS = 7;
/** Snow lying this deep (0..1) hides it. */
const SNOWED = 0.2;

// Colours are laid on the lawn's own, about 1; a flower's is divided by a lawn's middle colour, so it comes out its own.
const own = (red: number, green: number, blue: number) => new Color(red / 0.16, green / 0.275, blue / 0.076);
const WHITE = own(0.82, 0.82, 0.78), SUN = own(0.85, 0.55, 0.02), CLOCK = own(0.6, 0.6, 0.56), PINK = own(0.72, 0.6, 0.62), STEM = new Color(0.85, 1, 0.8), DARK = new Color(0.8, 0.95, 0.74), LEAF = new Color(0.5, 0.72, 0.75),
    /** (winter's, whatever the lawn is: a colour of its own, not on the lawn's) */ STRAW = new Color(0.66, 0.54, 0.26), WINTERS = new Set<Model>(['straw']);

class Lawn extends Blades {
    /** `n` places spread over the patch, closer in its middle. */
    each(n: number, at: (x: number, z: number, a: number, k: number) => void) {
        for (let k = 0; k < n; k++) { const a = k * 2.4 + this.r(), d = LAWN_PATCH * ((k + this.r()) / n) ** 0.7; at(Math.cos(a) * d, Math.sin(a) * d, this.r() * 6.283, k); }
    }
    /** `n` places in a few clumps, some close together and some strayed. */
    clumps(n: number, of: number, at: (x: number, z: number, a: number, k: number) => void) {
        const { r } = this, mid = Array.from({ length: Math.ceil(n / of) }, (_, i) => { const a = i * 2.4 + r(), d = LAWN_PATCH * 0.7 * Math.sqrt((i + r()) / Math.ceil(n / of)); return [Math.cos(a) * d, Math.sin(a) * d] as const; });
        for (let k = 0; k < n; k++) { const m = mid[Math.floor(k / of)]!, a = r() * 6.283, d = 0.34 * r(); at(m[0] + Math.cos(a) * d, m[1] + Math.sin(a) * d, r() * 6.283, k); }
    }
    /** Longer grass in small tufts. */
    tufts(n: number, blades: number) {
        this.each(n, (x, z, a) => {
            const size = 0.7 + this.r() * 0.6, tone = 0.95 + this.r() * 0.25;
            for (let i = 0; i < blades; i++) { const b = a + i * 2.4; this.blade(x + Math.cos(b) * 0.03, z + Math.sin(b) * 0.03, b, (0.12 + 0.09 * this.r()) * size, (0.03 + 0.07 * this.r()) * size, 1, new Color(0.6, 0.6, 0.6).multiplyScalar(tone), new Color(1.35, 1.4, 1.2).multiplyScalar(tone), false); }
        });
    }
    /** Leaves flat on the ground, round a place. */
    rosette(x: number, z: number, a: number, n: number, long: number, wide: number, c: Color) {
        for (let i = 0; i < n; i++) this.blade(x, z, a + (i / n) * 6.283, 0.03, long * (0.8 + 0.4 * this.r()), wide, c.clone().multiplyScalar(0.7), c, false);
    }
}
const patch = (seed: number, fill: (b: Lawn) => void): BufferGeometry => { const b = new Lawn(rng(seed)); fill(b); return b.g.geometry(); };
const MODELS = {
    tufts: () => patch(111, (b) => b.tufts(LITE ? 5 : 7, LITE ? 5 : 7)),
    daisies: () => patch(112, (b) => {
        b.clumps(LITE ? 24 : 36, 9, (x, z, a) => { const y = 0.05 + b.r() * 0.04; b.head(x, y, z, a, LITE ? 5 : 6, 0.017, 0.9, WHITE, 0.3); b.head(x, y + 0.004, z, a, 3, 0.009, 0.3, SUN, 0.3); });
        b.tufts(2, 5);
    }),
    dandelions: () => patch(113, (b) => b.each(LITE ? 7 : 9, (x, z, a) => { const y = 0.08 + b.r() * 0.08; b.rosette(x, z, a, 5, 0.12, 2, DARK); b.blade(x, z, a, y, 0.01, 0.5, STEM, STEM, false); b.head(x, y, z, a, 6, 0.026, 1.1, SUN, 0.25); })),
    clocks: () => patch(114, (b) => b.each(LITE ? 7 : 9, (x, z, a, k) => {
        const y = 0.16 + b.r() * 0.08;
        b.rosette(x, z, a, 5, 0.12, 2, DARK);
        b.blade(x, z, a, y, 0.01, 0.5, STEM, STEM, false);
        // (a ball: a disc from above and one seen from the side; a few still yellow)
        if (k % 4 === 0) return b.head(x, y - 0.08, z, a, 6, 0.026, 1.1, SUN, 0.25);
        b.head(x, y, z, a, 6, 0.026, 0.5, CLOCK, 0); b.head(x, y, z, a, 6, 0.026, 0.5, CLOCK, 1.6);
    })),
    leaves: () => patch(115, (b) => b.each(LITE ? 6 : 8, (x, z, a) => b.rosette(x, z, a, 6, 0.1, 2.2, DARK))),
    // last year's grass, bleached and bent over
    straw: () => patch(117, (b) => b.clumps(LITE ? 6 : 9, 3, (x, z, a) => {
        const tone = 0.85 + b.r() * 0.3;
        for (let i = 0; i < (LITE ? 6 : 8); i++) { const q = a + i * 2.4; b.blade(x + Math.cos(q) * 0.03, z + Math.sin(q) * 0.03, q, 0.08 + 0.1 * b.r(), 0.05 + 0.1 * b.r(), 1.1, STRAW.clone().multiplyScalar(0.6 * tone), STRAW.clone().multiplyScalar(tone), false); }
    })),
    clover: () => patch(116, (b) => {
        b.clumps(LITE ? 20 : 30, 10, (x, z, a) => { const c = LEAF.clone().multiplyScalar(0.85 + b.r() * 0.35), y = 0.03 + b.r() * 0.03; for (let i = 0; i < 3; i++) { const q = a + i * 2.094; b.head(x + Math.cos(q) * 0.028, y, z + Math.sin(q) * 0.028, q, 4, 0.027, 0.7, c, -0.2); } });
        b.clumps(LITE ? 9 : 12, 4, (x, z, a, k) => { const y = 0.075 + b.r() * 0.04, c = k % 3 ? WHITE : PINK; b.head(x, y, z, a, 5, 0.017, 0.6, c, 0.2); b.head(x, y - 0.004, z, a, 5, 0.017, 0.5, c.clone().multiplyScalar(0.75), 1.5); });
    }),
};
type Model = keyof typeof MODELS;
const made: Partial<Record<Model, BufferGeometry>> = {};
/** A patch of `name`, made once. */
export const lawnPatch = (name: Model) => (made[name] ??= MODELS[name]());
const mat = grassMaterial(0, REACH, GROWS), linear = new Color();

/** Puts what grows in a tile's lawns in place by `stand` (trees.ts); what it gives takes it away. */
export function buildLawn(t: GenTile, patches: Float32Array, stand: PutStand): (() => void) | null {
    const day = dayOfYear(environment.date), dull = seasonLook.value.w, by = new Map<Model, Lying[]>();
    for (let i = 0; i < patches.length; i += LAWN_EACH) {
        const look = lawnLook(LAWN_KINDS[patches[i + 4]!]!, day);
        if (look) (by.get(look) ?? by.set(look, []).get(look)!).push({ x: patches[i]!, z: patches[i + 1]!, yaw: patches[i + 2]!, s: patches[i + 3]! });
    }
    // the lawn's own colour, gone to straw in winter as the ground is (ground/materials.ts)
    // (without its roads and tracks: no patch is on one)
    const land = { areas: t.areas, rails: [], roads: [], homes: t.homes, buildings: t.buildings };
    const tint = (l: Lying, out: Float32Array, at: number) => {
        const [r, g, b] = groundColourAt(land, l.x, l.z);
        linear.setRGB(r / 255, g / 255, b / 255, 'srgb');
        const grey = linear.r * 0.3 + linear.g * 0.59 + linear.b * 0.11;
        out[at] = linear.r + (grey * 1.5 - linear.r) * dull; out[at + 1] = linear.g + (grey * 1.15 - linear.g) * dull; out[at + 2] = linear.b + (grey * 0.7 - linear.b) * dull;
    };
    const offs = [...by].map(([name, list]) => scatter(t, list, stand(list.length, lawnPatch(name), true, mat), { reach: REACH, grows: 0.01, wide: LAWN_PATCH, clear: LAWN_PATCH, hidden: () => environment.snowCover > SNOWED, ...(!WINTERS.has(name) && { tint }) }));
    return offs.length ? () => offs.forEach((off) => off()) : null;
}
