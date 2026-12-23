// The fallen leaves of litterPlan.ts near the camera: small flat leaves, yellow, red and brown while they fall, brown and fewer after the winter.
import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { TOUCH } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { asSeen, inView, mayBeInView } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { Geo } from './geo.ts';
import { PATCH, litterOf, lying } from './litterPlan.ts';
import type { TreeInst } from './placement.ts';
import { rng } from './rand.ts';
import { WHITE } from './species.ts';
import type { PutStand } from './undergrowth.ts';

/** Snow lying this deep (0..1) hides them. */
const SNOWED = 0.2;
/** How far (m) from the camera they lie; they shrink to nothing over the last metres. */
const REACH = TOUCH ? 22 : 32, GROWS = 8;
/** Leaves in a patch. */
const LEAVES = TOUCH ? 40 : 60;
const FRESH = [[0.62, 0.4, 0.05], [0.6, 0.33, 0.04], [0.55, 0.2, 0.035], [0.4, 0.09, 0.03], [0.3, 0.16, 0.06], [0.45, 0.36, 0.07]] as const, OLD = [[0.24, 0.13, 0.06], [0.19, 0.1, 0.05], [0.3, 0.18, 0.085]] as const;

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

/** Puts the leaves under a tile's trees in place by `stand` (trees.ts); what it gives takes them away. Null when none lie. */
export function buildLitter(t: GenTile, trees: readonly TreeInst[], stand: PutStand): (() => void) | null {
    const { x: leaves, y: autumn, w: dull } = seasonLook.value, list = litterOf(trees, lying(leaves, autumn, dull)), n = list.length;
    if (!n) return null;
    const models = made ??= { fresh: patch(91, FRESH), old: patch(92, OLD) }, put = stand(n, autumn > 0 && dull < 0.6 ? models.fresh : models.old);
    const m = new Float32Array(n * 16), c = new Float32Array(n * 3).fill(1), order = new Uint16Array(n), done = new Uint8Array(n), at = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);
    const one = new Matrix4(), q = new Quaternion(), turn = new Quaternion(), up = new Vector3(0, 1, 0), slope = new Vector3(), p = new Vector3(), sv = new Vector3(), whole = new Float32Array(n * 16);
    const near = new Uint16Array(n);
    let k = 0, snowed = false, lx = Infinity, lz = 0;
    /** Has those in view drawn, but for under snow. */
    const fill = () => {
        let seen = 0;
        if (!snowed) for (let j = 0; j < k; j++) { const o = near[j]! * 16; if (mayBeInView(m[o + 12]!, m[o + 13]!, m[o + 14]!, 2 * PATCH)) order[seen++] = near[j]!; }
        put.set(m, c, order, 0, seen, 0);
    };
    const far = asSeen(t.bounds, REACH, (x, z) => {
        // (asked again and again, also while the camera stands still, for snow comes and goes: little to do then)
        const was = snowed;
        snowed = environment.snowCover > SNOWED;
        if (was === snowed && Math.hypot(x - lx, z - lz) < 1.5) return;
        lx = x; lz = z;
        k = 0;
        list.forEach((l, i) => {
            const d = Math.hypot(l.x - x, l.z - z);
            if (d >= REACH) return;
            if (!done[i]) {
                // it lies on the slope
                done[i] = 1;
                slope.set(at(l.x - 1, l.z) - at(l.x + 1, l.z), 2, at(l.x, l.z - 1) - at(l.x, l.z + 1)).normalize();
                one.compose(p.set(l.x, at(l.x, l.z), l.z), q.setFromUnitVectors(up, slope).multiply(turn.setFromAxisAngle(up, l.yaw)), sv.setScalar(l.s)).toArray(whole, i * 16);
            }
            const s = Math.min(1, (REACH - d) / GROWS);
            for (let j = 0; j < 16; j++) m[i * 16 + j] = whole[i * 16 + j]! * (j < 12 ? s : 1);
            near[k++] = i;
        });
        fill();
    }, 0);
    const turned = inView(fill);
    return () => { far(); turned(); };
}
