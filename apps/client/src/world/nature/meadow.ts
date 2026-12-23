// The grass on the open fields and along the roads between them, near the camera: blades that stand up out of the field in
// its own colour (town-kit's open-ground.ts), daisies, buttercups and lupins among them from June to August, pale and low
// in winter, none in snow. Tufts are leaves of the crowns' atlas, the flowers plain triangles.
import { Color, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { openColour, tallAt, type GenTile } from '@elmhood/town-kit';
import { TOUCH } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { seasonLook } from '../../sky/materials.ts';
import { asSeen } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { Geo } from './geo.ts';
import { MEADOW_CELL, MEADOW_N, kindOf, type MeadowMask } from './meadowPlan.ts';
import { hashXZ, rng } from './rand.ts';
import { UV_GRASS, WHITE } from './species.ts';
import type { PutStand } from './undergrowth.ts';

/** How far (m) from the camera it stands; it grows up out of the ground over the last metres. */
const REACH = TOUCH ? 22 : 34, GROWS = 10;
/** Snow lying this deep (0..1) hides it. */
const SNOWED = 0.25;

/** A patch as wide as a cell: tufts of grass. Coloured round 1, for the field's colour to be laid on; `flowers` of what kind. */
function patch(seed: number, flowers: 'daisies' | 'lupins' | null): BufferGeometry {
    const g = new Geo(), r = rng(seed), half = MEADOW_CELL * 0.56;
    const spot = (): [number, number] => [(r() * 2 - 1) * half, (r() * 2 - 1) * half];
    const blade = (x: number, z: number, a: number, h: number, lean: number, w: number, foot: Color, tip: Color) => {
        const cs = Math.cos(a), sn = Math.sin(a), n: [number, number, number] = [cs * 0.35, 1, sn * 0.35];
        const p = [[x - sn * w, 0, z + cs * w], [x + sn * w, 0, z - cs * w], [x + cs * lean, h, z + sn * lean]] as const;
        const k = p.map((q, i) => g.vert([...q], n, WHITE[0], WHITE[1], i === 2 ? tip : foot));
        g.idx.push(k[0]!, k[1]!, k[2]!);
    };
    // tufts: leaves of the atlas' grass standing every way, leaning a little
    for (let t = 0; t < 17; t++) {
        const [x, z] = spot(), a = (t + r() * 0.8) * 1.9, w = 0.3 + r() * 0.2, h = 0.4 + r() * 0.22, lean = (r() - 0.5) * 0.3, cs = Math.cos(a), sn = Math.sin(a), tone = 0.9 + r() * 0.25, k = g.count, flip = r() < 0.5 ? 1 : 0;
        for (const [s, top] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) g.vert([x + cs * s * w - sn * lean * top, h * top, z + sn * s * w + cs * lean * top], [cs * s * 0.3, 1, sn * s * 0.3], UV_GRASS[(s > 0 ? 1 : 0) ^ flip]!, top * 0.985 + 0.01, new Color(1, 1, 1).multiplyScalar(tone * (top ? 2.5 : 1.75)));
        g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    // a flower's colour is divided by what is laid on it (a field's middle colour), so it comes out its own
    const own = (red: number, green: number, blue: number) => new Color(red / 0.21, green / 0.27, blue / 0.075);
    const stem = new Color(0.7, 0.8, 0.6);
    if (flowers === 'daisies') for (let k = 0; k < 9; k++) {
        const [x, z] = spot(), h = 0.38 + r() * 0.2, yellow = k > 5, w = yellow ? 0.028 : 0.042, c = yellow ? own(0.8, 0.55, 0.02) : own(0.8, 0.8, 0.74), a = r() * 6.28;
        blade(x, z, a, h, 0.03, 0.008, stem, stem);
        // (a head of two triangles, tilted a little to one side)
        const cs = Math.cos(a) * w, sn = Math.sin(a) * w, o = [x + Math.cos(a) * 0.03, h, z + Math.sin(a) * 0.03] as const;
        const v = ([[cs, sn, 0.35], [-sn, cs, 0], [-cs, -sn, -0.35], [sn, -cs, 0]] as const).map(([dx, dz, up]) => g.vert([o[0] + dx, o[1] - up * w, o[2] + dz], [0, 1, 0], WHITE[0], WHITE[1], c));
        g.idx.push(v[0]!, v[2]!, v[1]!, v[0]!, v[3]!, v[2]!);
    }
    if (flowers === 'lupins') for (let k = 0; k < 6; k++) {
        const [x, z] = [(r() - 0.5) * half * 1.3, (r() - 0.5) * half * 1.3], h = 0.55 + r() * 0.3, c = r() < 0.65 ? own(0.16, 0.08, 0.42) : own(0.55, 0.14, 0.3), pale = c.clone().multiplyScalar(1.7);
        for (let i = 0; i < 5; i++) { const a = i * 1.257 + r(); blade(x, z, a, 0.2 + r() * 0.08, 0.2, 0.04, new Color(0.55, 0.75, 0.7), new Color(0.7, 0.95, 0.9)); }
        // the spike: three long leaves of colour round the stem, standing on their points
        for (let i = 0; i < 3; i++) {
            const a = i * 2.094 + r(), cs = Math.cos(a) * 0.045, sn = Math.sin(a) * 0.045;
            const v = ([[0, h * 0.42, 0, c], [cs, h * 0.55, sn, c], [0, h, 0, pale], [-cs, h * 0.55, -sn, c]] as const).map(([dx, y, dz, q]) => g.vert([x + dx, y, z + dz], [Math.sin(a), 0.5, Math.cos(a)], WHITE[0], WHITE[1], q));
            g.idx.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!);
        }
    }
    return g.geometry();
}

let made: Record<'plain' | 'daisies' | 'lupins', BufferGeometry> | undefined;

/** A steady 0..1 for a place's stretch of flowers: they stand many together. */
const stretch = (x: number, z: number, wide: number, salt: number) => rng(hashXZ(Math.floor(x / wide), Math.floor(z / wide), salt))();

const linear = new Color();
/** What the blades at (x, z) are coloured with: the field's colour there, gone to straw in winter, paler than the ground under it (ground/materials.ts TERRAIN_FRAG). */
function fieldColour(kind: 'base' | 'grass' | 'farmland', x: number, z: number, out: Float32Array, at: number) {
    const [r, g, b] = openColour(kind, x, z), dull = seasonLook.value.w;
    linear.setRGB(r / 255, g / 255, b / 255, 'srgb');
    const l = linear.r * 0.3 + linear.g * 0.59 + linear.b * 0.11;
    out[at] = linear.r + (l * 1.5 - linear.r) * dull;
    out[at + 1] = linear.g + (l * 1.05 - linear.g) * dull;
    out[at + 2] = linear.b + (l * 0.61 - linear.b) * dull;
}

/** Puts the grass of a tile's fields in place by `stand` (trees.ts); what it gives takes it away. */
export function buildMeadow(t: GenTile, mask: MeadowMask, stand: PutStand): () => void {
    const models = made ??= { plain: patch(81, null), daisies: patch(82, 'daisies'), lupins: patch(83, 'lupins') };
    const most = Math.ceil((2 * REACH / MEADOW_CELL + 1) ** 2), { minX, minZ } = t.bounds;
    const kinds = (['plain', 'daisies', 'lupins'] as const).map((name) => ({ name, n: 0, m: new Float32Array(most * 16), c: new Float32Array(most * 3), order: Uint16Array.from({ length: most }, (_, i) => i), stand: stand(most, models[name], true) }));
    const up = new Vector3(0, 1, 0), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3();
    return asSeen(t.bounds, REACH, (x, z) => {
        for (const k of kinds) k.n = 0;
        const { y: autumn, w: dull } = seasonLook.value, flowers = dull < 0.05 && autumn === 0, high = 1 - 0.45 * dull;
        const cell = (v: number, o: number) => Math.floor((v - o) / MEADOW_CELL), clamp = (v: number) => Math.max(0, Math.min(MEADOW_N - 1, v));
        if (environment.snowCover < SNOWED && x > minX - REACH && x < minX + 250 + REACH && z > minZ - REACH && z < minZ + 250 + REACH) {
            for (let j = clamp(cell(z - REACH, minZ)); j <= clamp(cell(z + REACH, minZ)); j++) for (let i = clamp(cell(x - REACH, minX)); i <= clamp(cell(x + REACH, minX)); i++) {
                const kind = kindOf(mask, j * MEADOW_N + i);
                if (!kind || kind === 'forest') continue;
                const gx = minX + (i + 0.5) * MEADOW_CELL, gz = minZ + (j + 0.5) * MEADOW_CELL, d = Math.hypot(gx - x, gz - z), tall = tallAt(kind, gx, gz);
                if (d >= REACH || tall < 0.1) continue;
                const seed = rng(hashXZ(gx, gz, 91)), f = seed();
                const k = kinds[!flowers || tall < 0.3 ? 0 : tall > 0.7 && stretch(gx, gz, 31, 93) < 0.3 && f < 0.75 ? 2 : stretch(gx, gz, 23, 92) < 0.55 && f < 0.7 ? 1 : 0]!;
                const s = (0.45 + 0.75 * tall) * high * Math.min(1, (REACH - d) / GROWS);
                m.compose(p.set(gx, sampleGrid(t.terrain[0], gx, gz) - 0.02, gz), q.setFromAxisAngle(up, Math.floor(seed() * 4) * 1.5708), sv.set(1, s, 1)).toArray(k.m, k.n * 16);
                fieldColour(kind, gx, gz, k.c, k.n * 3);
                k.n++;
            }
        }
        for (const k of kinds) k.stand.set(k.m, k.c, k.order, 0, k.n, 0);
    });
}
