// The fallen leaves of litterPlan.ts near the camera: small flat leaves, yellow, red and brown while they fall, brown and fewer after the winter.
import { Color, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { LITE } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { Geo } from './geo.ts';
import { PATCH, litterOf, type Litter } from './litterPlan.ts';
import type { TreeInst } from './placement.ts';
import { rng } from './rand.ts';
import { scatter } from './scatter.ts';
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

function patch(seed: number, colours: readonly (readonly [number, number, number])[]): BufferGeometry {
    const g = new Geo(), r = rng(seed);
    for (let i = 0; i < LEAVES; i++) {
        const a = i * 2.4 + r(), d = PATCH * Math.sqrt((i + r()) / LEAVES), x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * 6.28, long = 0.034 + r() * 0.026, wide = long * (0.65 + r() * 0.25), y = 0.012 + r() * 0.015, tip = r() * 0.022;
        const cs = Math.cos(turn), sn = Math.sin(turn), c = new Color(...colours[Math.floor(r() * colours.length)]!).multiplyScalar(0.75 + r() * 0.5), k = g.count, n: [number, number, number] = [(r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5];
        // four corners, a little curled up at one end
        for (const [u, v, h] of [[-long, 0, 0], [0, -wide, tip * 0.4], [long, 0, tip], [0, wide, 0]] as const) g.vert([x + cs * u - sn * v, y + h, z + sn * u + cs * v], n, WHITE[0], WHITE[1], c);
        g.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    return g.geometry();
}
let made: Record<'fresh' | 'old', BufferGeometry> | undefined;

/** Puts the leaves under a tile's trees in place by `stand` (trees.ts); what it gives takes them away. Null when none lie. `tops`: the pavements they lie on (litterPlan.ts). */
export function buildLitter(t: GenTile, trees: readonly TreeInst[], stand: PutStand, tops?: ArrayLike<number>): (() => void) | null {
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, list = litterOf(trees, { leaves, autumn, dull }, tops), n = list.length;
    if (!n) return null;
    const models = made ??= { fresh: patch(91, FRESH), old: patch(92, OLD) }, fresh = autumn > 0 && dull < 0.6, put = stand(n, fresh ? models.fresh : models.old, fresh);
    return scatter(t, list, put, { reach: REACH, grows: GROWS, wide: PATCH, hidden: () => environment.snowCover > SNOWED, ...(fresh && { tint: (l, out, at) => { const [, r, g, b] = TURNED[(l as Litter).hue]!; out[at] = r * LIGHT; out[at + 1] = g * LIGHT; out[at + 2] = b * LIGHT; } }) });
}
