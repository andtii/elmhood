// Trees of one tile, drawn from placeTrees (placement.ts: species, size, yaw and tint per tree,
// shared with the trunk colliders): per species an InstancedMesh for each part of its three models,
// and each tree in the one that suits how far from the camera it is (species.ts).
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { vegetationMaterial } from './materials.ts';
import { barkTexture, leafTexture } from './textures.ts';
import { seasonLook } from '../../sky/materials.ts';
import { SPECIES, speciesModels, type Species } from './species.ts';
import type { TreeInst } from './placement.ts';
import { LITE, LITEST } from '../../device.ts';
import { firstThrow } from '../nearShadows.ts';
import { bareModel } from './bare.ts';
import { boughMaterial, twigMaterial } from './twigMaterial.ts';
import { treeNow } from './turn.ts';
import { buildDrifts } from './drifts.ts';
import { buildLawn } from './lawn.ts';
import { buildGutters, buildLitter, buildWindrows } from './litter.ts';
import { buildMeadow } from './meadow.ts';
import type { MeadowMask } from './meadowPlan.ts';
import { buildUndergrowth, type PutStand } from './undergrowth.ts';
import type { Growth } from './undergrowthPlan.ts';
import { BUSH, bushLook, bushModels, type BushAt } from './bush.ts';
import { asSeen, IN_FULL, inView, mayBeInView, sortSeen } from '../asSeen.ts';

/** How far (m) from the camera trees are drawn in full, and coarse; beyond that as one mesh. */
const NEAR = LITE ? 45 : 70, MID = LITE ? 130 : 220;
/** A tree reaches at most this far (m) from its foot. */
const REACH = 26;

const mats: Record<'leaves' | 'bark' | 'low' | 'lowBroad' | 'bush' | 'lowBush', Material> = {
    leaves: vegetationMaterial({ map: leafTexture, alphaTest: 0.45, doubleSided: true, ambient: 0.55, translucency: 1, sway: true, season: 'cards', see: 'vertex' }),
    bark: vegetationMaterial({ map: barkTexture, ambient: 0.6, see: 'pixel' }),
    /** the far models, solid: a conifer's, and that of a tree that sheds its leaves */
    low: vegetationMaterial({ ambient: 0.6, translucency: 0.4 }),
    lowBroad: vegetationMaterial({ ambient: 0.6, translucency: 0.4, season: 'far' }),
    /** a bush, in full, far off, and its bare boughs: less light comes through it than through a crown high up, so that in the evening it is as dark as the hedge beside it */
    bush: vegetationMaterial({ map: leafTexture, alphaTest: 0.45, doubleSided: true, ambient: 0.5, translucency: 0.15, sway: true, season: 'cards', bush: true, see: 'vertex' }),
    lowBush: vegetationMaterial({ ambient: 0.5, translucency: 0.15, doubleSided: true, season: 'far', bush: true }),
};

/** Made when a bare tree is first drawn. */
let twigs: Material | undefined, boughs: Material | undefined;

/** One model's meshes for some of a species' trees: they share where the trees stand. */
class Stand {
    readonly meshes: InstancedMesh[];
    private matrix: InstancedBufferAttribute;
    private colour: InstancedBufferAttribute;
    /** the trees that throw a shadow: the first ones */
    private throwing = 0;

    constructor(most: number, parts: { geo: BufferGeometry; mat: Material; tinted: boolean; shadow: boolean }[], parent: Group, /** how far (m) one reaches from its foot */ private readonly reach = REACH) {
        this.matrix = new InstancedBufferAttribute(new Float32Array(most * 16), 16);
        this.colour = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
        this.meshes = parts.map(({ geo, mat, tinted, shadow }) => {
            const im = new InstancedMesh(geo, mat, 0);
            im.instanceMatrix = this.matrix;
            if (tinted) im.instanceColor = this.colour;
            im.boundingSphere = new Sphere();
            im.castShadow = shadow;
            im.receiveShadow = true;
            im.visible = false;
            firstThrow(im, () => this.throwing);
            parent.add(im);
            return im;
        });
    }

    /** Puts trees order[from .. to) here, of which `throwing` throw a shadow. */
    set(matrices: Float32Array, colours: Float32Array, order: Uint16Array, from: number, to: number, throwing: number) {
        const n = to - from, { matrix, colour } = this;
        this.throwing = throwing;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (let i = 0; i < n; i++) {
            const k = order[from + i]!, o = k * 16;
            for (let j = 0; j < 16; j++) matrix.array[i * 16 + j] = matrices[o + j]!;
            for (let j = 0; j < 3; j++) colour.array[i * 3 + j] = colours[k * 3 + j]!;
            const x = matrices[o + 12]!, y = matrices[o + 13]!, z = matrices[o + 14]!;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        }
        for (const [a, size] of [[matrix, 16], [colour, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = n > 0; }
        for (const im of this.meshes) {
            im.count = n;
            im.visible = n > 0;
            if (!n) continue;
            im.boundingSphere!.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
            im.boundingSphere!.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + this.reach;
        }
    }
}

/** A ball round all of a model, its middle straight over the foot. */
function ballOf(g: BufferGeometry) {
    const p = g.getAttribute('position').array;
    let low = Infinity, high = -Infinity, r = 0;
    for (let i = 1; i < p.length; i += 3) { low = Math.min(low, p[i]!); high = Math.max(high, p[i]!); }
    const y = (low + high) / 2;
    for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i]!, p[i + 1]! - y, p[i + 2]!));
    return { y, r };
}

type Trees = {
    object: Group;
    dispose(): void;
};

/** Low things of the crowns' material, or one of their own, put in place by `build`. */
function low(name: string, build: (stand: PutStand) => (() => void) | null): Trees | null {
    const object = new Group(), stands: Stand[] = [];
    object.name = name;
    const off = build((most, geo, tinted = false, mat = mats.leaves) => { const s = new Stand(most, [{ geo, mat, tinted, shadow: false }], object, 2.5); stands.push(s); return s; });
    return off && { object, dispose: () => { off(); stands.forEach((s) => s.meshes.forEach((im) => im.dispose())); } };
}
/** A wood's undergrowth (undergrowth.ts): `clear` says where nothing may stand. */
export const undergrowth = (t: GenTile, list: readonly Growth[], clear: (x: number, z: number) => boolean = () => true) => low('undergrowth', (stand) => buildUndergrowth(t, list, clear, stand, mats.bark));
/** The leaves that have fallen from `trees` (litter.ts). */
export const litter = (t: GenTile, trees: readonly TreeInst[], tops?: ArrayLike<number>) => low('litter', (stand) => buildLitter(t, trees, stand, tops));
/** The leaves the wind has gathered in a tile (litter.ts), of the heaps its worker found. */
export const windrows = (t: GenTile, rows: Float32Array) => low('windrows', (stand) => buildWindrows(t, rows, stand));
/** And those along its kerbs. */
export const gutters = (t: GenTile, rows: Float32Array) => low('gutters', (stand) => buildGutters(t, rows, stand));
/** The snow round the trunks of `trees`, while it lies deep (drifts.ts). */
export const drifts = (t: GenTile, trees: readonly TreeInst[]) => low('drifts', (stand) => buildDrifts(t, trees, stand));
/** `?meadow=off` leaves it out (to compare, and `pnpm perf --query meadow=off` to price it). */
const NO_MEADOW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('meadow') === 'off';
/** The tall grass on its fields (meadow.ts), where `mask` has any. */
export const meadow = (t: GenTile, mask: MeadowMask | null) => (mask && !NO_MEADOW ? low('meadow', (stand) => buildMeadow(t, mask, stand)) : null);

/** What grows in a tile's lawns (lawn.ts), of the patches its worker found. */
export const lawn = (t: GenTile, patches: Float32Array) => low('lawn', (stand) => buildLawn(t, patches, stand));

/** A bush in full is drawn no farther off than this (m), its flowers a little less far. */
const BUSH_NEAR = LITE ? 32 : 55;
/** The bushes of a tile's gardens (bush.ts), of the crowns' materials: in full near the camera, else as a few solid lumps; none beyond `far` m, where that is given. */
export function buildBushes(t: Pick<GenTile, 'bounds'>, list: readonly BushAt[], far?: number): Trees | null {
    if (!list.length) return null;
    const object = new Group(), n = list.length, md = bushModels(), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), up = new Vector3(0, 1, 0), col = new Color();
    object.name = 'bushes';
    const at = new Float32Array(n * 2), matrices = new Float32Array(n * 16), colours = new Float32Array(n * 3), blooms = new Float32Array(n * 3), boughs = new Float32Array(n * 3), looks = list.map((b) => ({ ...bushLook(b.v), ...(b.bloom && { bloom: b.bloom }), ...(b.high && { high: b.high / (b.s * BUSH.high) }) }));
    list.forEach((b, i) => {
        m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.yaw), new Vector3(b.s * looks[i]!.wide, b.s * looks[i]!.high, b.s * looks[i]!.wide)).toArray(matrices, i * 16);
        col.setHSL(...looks[i]!.hsl).toArray(colours, i * 3);
        boughs.set(looks[i]!.bough, i * 3);
        blooms.set(looks[i]!.bloom ?? [0, 0, 0], i * 3);
        at.set([b.x, b.z], i * 2);
    });
    const order = new Uint16Array(n), flowering = new Uint16Array(n), { x: leaves, y: autumn } = seasonLook.value;
    const near = new Stand(n, [{ geo: md.near, mat: mats.bush, tinted: true, shadow: leaves > 0.35 }], object, 3), low = new Stand(n, [{ geo: md.low, mat: mats.lowBush, tinted: true, shadow: false }], object, 3);
    // (from when the leaves are out until they turn)
    const blossom = (full: boolean) => ({ full, stand: new Stand(n, [{ geo: full ? md.full : md.bloom, mat: mats.bush, tinted: true, shadow: false }], object, 3) });
    const blossoms = leaves > 0.9 && autumn === 0 ? [false, true].filter((full) => looks.some((l, i) => l.bloom && !!list[i]!.full === full)).map(blossom) : [];
    // (some have shed their leaves)
    const bare = leaves < 1 ? new Stand(n, [{ geo: md.twigs, mat: mats.lowBush, tinted: true, shadow: false }], object, 3) : null;
    const away = new Uint16Array(far ? n : 0), some = new Uint16Array(far ? n : 0);
    let off = 0;
    /** Has those farther off that are in view drawn. */
    const looked = () => {
        let k = 0;
        for (let i = 0; i < off; i++) { const o = away[i]! * 16; if (mayBeInView(matrices[o + 12]!, matrices[o + 13]!, matrices[o + 14]!, 2)) some[k++] = away[i]!; }
        low.set(matrices, colours, some, 0, k, 0);
    };
    const unseen = asSeen(t.bounds, far ?? BUSH_NEAR, (x, z) => {
        const c = sortSeen(at, x, z, order, IN_FULL ? Infinity : BUSH_NEAR, far ?? BUSH_NEAR);
        // (a garden's lie close together, and its tile is out of view as a whole; those that lie all over town are drawn where one looks)
        if (far) { away.set(order.subarray(c.near, c.near + c.mid)); off = c.mid; }
        near.set(matrices, colours, order, 0, c.near, c.near);
        if (far) looked(); else low.set(matrices, colours, order, c.near, n, 0);
        bare?.set(matrices, boughs, order, 0, c.near, 0);
        for (const { full, stand } of blossoms) {
            let k = 0;
            for (let i = 0; i < c.near; i++) if (looks[order[i]!]!.bloom && !!list[order[i]!]!.full === full) flowering[k++] = order[i]!;
            stand.set(matrices, blooms, flowering, 0, k, 0);
        }
    });
    const turned = far ? inView(looked) : null;
    return { object, dispose: () => { unseen(); turned?.(); for (const s of [near, low, bare, ...blossoms.map((b) => b.stand)]) s?.meshes.forEach((im) => im.dispose()); } };
}

export function buildTrees(t: GenTile, trees: readonly TreeInst[]): Trees | null {
    if (!trees.length) return null;
    const models = speciesModels();
    const per = new Map<Species, TreeInst[]>();
    for (const it of trees) {
        if (!per.has(it.sp)) per.set(it.sp, []);
        per.get(it.sp)!.push(it);
    }

    const object = new Group();
    object.name = 'trees';
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3(), up = new Vector3(0, 1, 0);
    const col = new Color();
    const kinds = SPECIES.filter((sp) => per.has(sp)).map((sp) => {
        const list = per.get(sp)!, n = list.length, md = models[sp];
        const at = new Float32Array(n * 2), size = new Float32Array(n), matrices = new Float32Array(n * 16), colours = new Float32Array(n * 3);
        list.forEach((it, i) => {
            q.setFromAxisAngle(up, it.yaw);
            m.compose(p.set(it.x, it.y, it.z), q, sv.set(it.s, it.sy, it.s)).toArray(matrices, i * 16);
            col.setHSL(it.hsl[0], it.hsl[1], it.hsl[2]).toArray(colours, i * 3);
            at.set([it.x, it.z], i * 2);
            // (a small one is seen as large from nearer by, so it need not be in full from as far)
            size[i] = Math.min(1, it.s * 1.6);
        });
        const broad = sp !== 'spruce' && sp !== 'pine';
        // bare twigs throw next to no shadow (and the shadow map can't tell them from leaves)
        const { x: leaves, y: autumn, w: dull } = seasonLook.value, now = { leaves, autumn, dull };
        const shadow = !(broad && (sp === 'oak' && autumn > 0 ? dull > 0.62 : leaves < 0.35));
        const stand = (trunk: BufferGeometry, crown: BufferGeometry) => new Stand(n, [
            { geo: trunk, mat: mats.bark, tinted: false, shadow: true }, { geo: crown, mat: mats.leaves, tinted: true, shadow },
        ], object);
        // (an oak brown among bare trees has shed half of them on a phone: near by they cost it more than the same tree bare)
        const crown = LITEST && md.thin && autumn > 0 && dull > 0.2 ? md.thin : md.crown;
        // those that have shed their leaves have boughs and twigs of their own while they are near (bare.ts)
        const own = broad ? bareModel(sp) : null, shed = Uint8Array.from(list, (it) => (own && treeNow(it, now).bare ? 1 : 0)), some = shed.includes(1);
        const bareStand = (wood: BufferGeometry, twig: BufferGeometry) => new Stand(n, [{ geo: wood, mat: boughs ??= boughMaterial(), tinted: false, shadow: true }, { geo: twig, mat: twigs ??= twigMaterial(), tinted: false, shadow: false }], object);
        return {
            shed: some ? shed : null, part: new Uint16Array(some ? n : 0),
            bare: some && own ? bareStand(own.wood, own.twigs) : null, bareMid: some && own ? bareStand(own.midWood, own.midTwigs) : null,
            at, size, matrices, colours, order: new Uint16Array(n), shown: new Uint16Array(n), far: 0, ball: ballOf(md.low),
            near: stand(md.trunk, crown), mid: stand(md.midTrunk, md.midCrown),
            low: new Stand(n, [{ geo: md.low, mat: broad ? mats.lowBroad : mats.low, tinted: true, shadow: false }], object),
        };
    });
    /** Has the trees order[from .. to), of which the first `throwing` throw a shadow, drawn by `leafy`, and those that are bare by `bare`. */
    const spread = (k: (typeof kinds)[number], leafy: Stand, bare: Stand | null, from: number, to: number, throwing: number) => {
        const { shed, order, part, matrices, colours } = k;
        if (!shed || !bare) return leafy.set(matrices, colours, order, from, to, throwing);
        let n = from, dark = 0;
        for (const now of [0, 1]) {
            const first = n;
            dark = 0;
            for (let i = from; i < to; i++) if (shed[order[i]!] === now) { part[n++] = order[i]!; if (i - from < throwing) dark++; }
            (now ? bare : leafy).set(matrices, colours, part, first, n, dark);
        }
    };
    /** Those far off are by far the most, and throw no shadow: only the ones in view are drawn. */
    const fillFar = (k: (typeof kinds)[number]) => {
        const { matrices: m, order, shown, ball } = k;
        let n = 0;
        for (let i = k.far; i < order.length; i++) {
            const o = order[i]! * 16, tall = m[o + 5]!;
            if (mayBeInView(m[o + 12]!, m[o + 13]! + ball.y * tall, m[o + 14]!, ball.r * Math.max(tall, Math.hypot(m[o]!, m[o + 2]!)))) shown[n++] = order[i]!;
        }
        k.low.set(m, k.colours, shown, 0, n, 0);
    };
    const unseen = asSeen(t.bounds, MID, (x, z) => {
        for (const k of kinds) {
            const c = sortSeen(k.at, x, z, k.order, IN_FULL ? Infinity : NEAR, MID, undefined, k.size);
            spread(k, k.near, k.bare, 0, c.near, c.near);
            spread(k, k.mid, k.bareMid, c.near, c.near + c.mid, c.shadow);
            k.far = c.near + c.mid;
            fillFar(k);
        }
    });
    const away = inView(() => kinds.forEach(fillFar));
    return { object, dispose: () => { unseen(); away(); kinds.forEach((k) => [k.near, k.mid, k.low, k.bare, k.bareMid].forEach((s) => s?.meshes.forEach((im) => im.dispose()))); } };
}
