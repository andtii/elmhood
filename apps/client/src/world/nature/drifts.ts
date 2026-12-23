// Snow round the foot of a trunk: a hollow close to it, where the crown keeps the snow off, and a low drift outside that. Only while deep snow lies;
// as it thaws the drifts sink into the ground.
import { Color, MeshStandardMaterial, type BufferGeometry } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { LITE } from '../../device.ts';
import { environment } from '../../sky/environment.ts';
import { snowTexture } from '../ground/textures.ts';
import { Geo } from './geo.ts';
import { TRUNK, type TreeInst } from './placement.ts';
import { hashXZ, rng } from './rand.ts';
import { scatter, type Lying } from './scatter.ts';
import type { PutStand } from './undergrowth.ts';

/** How far (m) from the camera they are drawn, and over how many of the last they sink away. */
const REACH = LITE ? 18 : 28, GROWS = 6;
/** With so much snow (0..1) they stand in full; with less they sink, and at the least of it none is there: the ground is bare in patches then. */
const DEEP = 0.96, THIN = 0.72;
/** How far down (m, at `s` 1) all of a drift is under the ground. */
const UNDER = 0.3;
export const sunk = (snow: number) => UNDER * Math.min(1, Math.max(0, (DEEP - snow) / (DEEP - THIN)));
/** The model's trunk is so wide (m, from its middle): a drift is made as much larger as the trunk is thicker. */
const TRUNK_R = 0.3;

/** The drift: rings round the trunk, [how far out, how high]; down in the hollow, up over the rim, out into the snow. Higher on one side. */
const RINGS = [[0.24, 0.01], [0.44, 0.05], [0.7, 0.2], [1, 0.12], [1.6, -0.03]] as const, SIDES = 9;
/** The light in each ring: down in the hollow there is little of it, and blue. */
const LIGHT = [[0.4, 0.47, 0.58], [0.62, 0.69, 0.79], [1.04, 1.04, 1.04], [1, 1, 1], [1, 1, 1]] as const;
export function drift(): BufferGeometry {
    const g = new Geo(), r = rng(95), wild = Array.from({ length: SIDES }, () => 0.85 + r() * 0.3);
    const high = (k: number, a: number) => RINGS[k]![1] * (k > 0 && k < 4 ? 1 + 0.45 * Math.cos(a) : 1), far = (k: number, i: number) => RINGS[k]![0] * (k > 1 ? wild[i % SIDES]! : 1);
    for (let k = 0; k < RINGS.length; k++) for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * 6.283, before = Math.max(0, k - 1), after = Math.min(RINGS.length - 1, k + 1), rise = (high(after, a) - high(before, a)) / (far(after, i) - far(before, i));
        // (level at its rim, so that it goes on into the ground without an edge)
        const n = k === RINGS.length - 1 ? 0 : -rise;
        g.vert([Math.cos(a) * far(k, i), high(k, a), Math.sin(a) * far(k, i)], [Math.cos(a) * n, 1, Math.sin(a) * n], 0, 0, new Color(...LIGHT[k]!));
    }
    for (let k = 0; k + 1 < RINGS.length; k++) for (let i = 0; i < SIDES; i++) { const a = k * SIDES + i, b = k * SIDES + (i + 1) % SIDES; g.idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    return g.geometry();
}

let made: { geo: BufferGeometry; mat: MeshStandardMaterial } | undefined;
/** One for each tree's foot: turned some way of its own, as much larger as its trunk is thicker. */
export const driftsOf = (trees: readonly TreeInst[]): Lying[] => trees.map((t) => { const r = rng(hashXZ(t.x, t.z, 96)); return { x: t.x, z: t.z, yaw: r() * 6.28, s: Math.max(0.35, Math.min(1.8, (Math.min(TRUNK[t.sp].r, 0.34) * t.s) / TRUNK_R)) }; });

/** The trees that have one: not those standing in paving, a slab over the ground that would cut the drift through. */
export function inSnow<T extends { x: number; z: number }>(t: Pick<GenTile, 'areas'>, trees: readonly T[]): T[] {
    const hard = t.areas.filter((a) => a.kind === 'paved' || a.kind === 'parking' || a.kind === 'platform');
    return trees.filter((p) => !hard.some((a) => inRing(a.ring, p.x, p.z)));
}

/** Puts the drifts round a tile's trunks in place by `stand` (trees.ts); what it gives takes them away. */
export function buildDrifts(t: GenTile, trees: readonly TreeInst[], stand: PutStand): (() => void) | null {
    const list = driftsOf(inSnow(t, trees));
    if (!list.length) return null;
    if (!made) {
        // (of the ground's kind, so that the snow on it is the ground's)
        made = { geo: drift(), mat: new MeshStandardMaterial({ vertexColors: true, roughness: 1 }) };
        made.mat.defines = { ...made.mat.defines, SNOW_DRIFTS: '' };
        made.mat.onBeforeCompile = (s) => { 
            s.uniforms.tDrifts = { value: snowTexture() };
            // (the snow has a colour of its own, whatever lies under it: the hollow's shade goes on that)
            s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\ndiffuseColor.rgb *= vColor.rgb;');
        };
        made.mat.customProgramCacheKey = () => 'drift';
    }
    return scatter(t, list, stand(list.length, made.geo, false, made.mat), { reach: REACH, grows: GROWS, wide: 1.5, hidden: () => environment.snowCover <= THIN, low: () => sunk(environment.snowCover) });
}
