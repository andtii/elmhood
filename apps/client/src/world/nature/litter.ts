// The fallen leaves of litterPlan.ts near the camera: small flat leaves, yellow, red and brown while they fall, brown and fewer after the winter.
import { Color, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { LITE } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { Geo } from './geo.ts';
import { GUTTER_EACH, PATCH, ROW_EACH, blown, litterOf, type Litter } from './litterPlan.ts';
import type { TreeInst } from './placement.ts';
import { rng } from './rand.ts';
import { scatter, type Lying } from './scatter.ts';
import { WHITE } from './species.ts';
import { TURNED } from './turn.ts';
import type { PutStand } from './undergrowth.ts';

/** Snow lying this deep (0..1) hides them. */
const SNOWED = 0.2;
/** How far (m) from the camera they lie; they shrink to nothing over the last metres. */
const REACH = LITE ? 22 : 32, GROWS = 8;
/** Leaves in a patch. */
const LEAVES = LITE ? 40 : 60;
/** The fresh ones go by their tree's colour: about 1, some gone darker or redder. */
const FRESH = [[1, 1, 1], [1.05, 1.05, 1], [0.95, 0.75, 0.9], [0.6, 0.5, 0.8], [1.1, 1.15, 1.1]] as const, LIGHT = 0.31;
const OLD = [[0.24, 0.13, 0.06], [0.19, 0.1, 0.05], [0.3, 0.18, 0.085]] as const;

/** Which way a leaf faces: curled and leaning, each its own way, so that the frost whitens one and hardly the next (it lies on what faces up). */
const leaning = (r: () => number): [number, number, number] => { const a = r() * 6.28, h = 0.7 + r() * 1.6; return [Math.cos(a) * h, 1, Math.sin(a) * h]; };

function patch(seed: number, colours: readonly (readonly [number, number, number])[]): BufferGeometry {
    const g = new Geo(), r = rng(seed);
    for (let i = 0; i < LEAVES; i++) {
        const a = i * 2.4 + r(), d = PATCH * Math.sqrt((i + r()) / LEAVES), x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * 6.28, long = 0.034 + r() * 0.026, wide = long * (0.65 + r() * 0.25), y = 0.012 + r() * 0.015, tip = r() * 0.022;
        const cs = Math.cos(turn), sn = Math.sin(turn), c = new Color(...colours[Math.floor(r() * colours.length)]!).multiplyScalar(0.75 + r() * 0.5), k = g.count, n = leaning(r);
        // four corners, a little curled up at one end
        for (const [u, v, h] of [[-long, 0, 0], [0, -wide, tip * 0.4], [long, 0, tip], [0, wide, 0]] as const) g.vert([x + cs * u - sn * v, y + h, z + sn * u + cs * v], n, WHITE[0], WHITE[1], c);
        g.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    return g.geometry();
}
/** A long heap of them, thickest in its middle, along x; its back to the wall (−z). */
const WALL = { seed: 93, half: 0.85, back: -0.24, out: 0.62, high: 0.11 };
/** The strip along a kerb: longer, narrower and lower than the kerb, which is at z 0. */
const CURB = { seed: 94, half: 1.05, back: 0.04, out: 0.36, high: 0.05 };
function heap({ seed, half, back, out: wide, high: top }: typeof WALL, colours: readonly (readonly [number, number, number])[] = OLD): BufferGeometry {
    const g = new Geo(), r = rng(seed), many = LITE ? 44 : 75;
    for (let i = 0; i < many; i++) {
        const x = (r() + r() - 1) * half, out = r() ** 1.6, z = back + wide * out, high = 0.02 + top * (1 - out) * Math.max(0, 1 - Math.abs(x) / (half + 0.05)), turn = r() * 6.28, long = 0.034 + r() * 0.03, broad = long * 0.75, cs = Math.cos(turn), sn = Math.sin(turn), c = new Color(...colours[Math.floor(r() * colours.length)]!).multiplyScalar(0.55 + r() * 0.75), k = g.count, tip = (r() - 0.3) * 0.03, n = leaning(r);
        for (const [u, v, h] of [[-long, 0, 0], [0, -broad, tip * 0.4], [long, 0, tip], [0, broad, 0]] as const) g.vert([x + cs * u - sn * v, high * (0.4 + 0.6 * r()) + h, z + sn * u + cs * v], n, WHITE[0], WHITE[1], c);
        g.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    return g.geometry();
}
let heaped: BufferGeometry | undefined;
/** Puts the leaves blown together in a tile (litterPlan.ts windrows, found by its worker) in place by `stand`; what it gives takes them away. */
export function buildWindrows(t: GenTile, rows: Float32Array, stand: PutStand): (() => void) | null {
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, share = blown({ leaves, autumn, dull }), list: Lying[] = [];
    for (let i = 0; i < rows.length; i += ROW_EACH) if (rows[i + 4]! < share) list.push({ x: rows[i]!, z: rows[i + 1]!, yaw: rows[i + 2]!, s: rows[i + 3]! });
    return list.length ? scatter(t, list, stand(list.length, heaped ??= heap(WALL)), { reach: REACH, grows: GROWS, wide: 1.2, hidden: () => environment.snowCover > SNOWED }) : null;
}

let curbs: Record<'fresh' | 'old', BufferGeometry> | undefined;
/** The same for the leaves along the kerbs (litterPlan.ts gutters): their tree's colour while they fall, brown after. */
export function buildGutters(t: GenTile, rows: Float32Array, stand: PutStand): (() => void) | null {
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, share = blown({ leaves, autumn, dull }), list: Litter[] = [];
    for (let i = 0; i < rows.length; i += GUTTER_EACH) if (rows[i + 4]! < share) list.push({ x: rows[i]!, z: rows[i + 1]!, yaw: rows[i + 2]!, s: rows[i + 3]!, y: rows[i + 5]!, hue: rows[i + 6]! });
    if (!list.length) return null;
    const models = curbs ??= { fresh: heap(CURB, FRESH), old: heap(CURB) }, fresh = isFresh(autumn, dull);
    return scatter(t, list, stand(list.length, fresh ? models.fresh : models.old, fresh), { reach: REACH, grows: GROWS, wide: 1.3, hidden: () => environment.snowCover > SNOWED, ...(fresh && { tint: turnedTint }) });
}

/** Do the leaves on the ground still have their trees' colours? */
const isFresh = (autumn: number, dull: number) => autumn > 0 && dull < 0.6;
const turnedTint = (l: Lying, out: Float32Array, at: number) => { const [, r, g, b] = TURNED[(l as Litter).hue]!; out[at] = r * LIGHT; out[at + 1] = g * LIGHT; out[at + 2] = b * LIGHT; };
let made: Record<'fresh' | 'old', BufferGeometry> | undefined;

/** Puts the leaves under a tile's trees in place by `stand` (trees.ts); what it gives takes them away. Null when none lie. `tops`: the pavements they lie on (litterPlan.ts). */
export function buildLitter(t: GenTile, trees: readonly TreeInst[], stand: PutStand, tops?: ArrayLike<number>): (() => void) | null {
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, list = litterOf(trees, { leaves, autumn, dull }, tops), n = list.length;
    if (!n) return null;
    const models = made ??= { fresh: patch(91, FRESH), old: patch(92, OLD) }, fresh = isFresh(autumn, dull), put = stand(n, fresh ? models.fresh : models.old, fresh);
    return scatter(t, list, put, { reach: REACH, grows: GROWS, wide: PATCH, hidden: () => environment.snowCover > SNOWED, ...(fresh && { tint: turnedTint }) });
}
