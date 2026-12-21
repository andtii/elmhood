// Trees of one tile, drawn from placeTrees (placement.ts: species, size, yaw and tint per tree,
// shared with the trunk colliders): per species an InstancedMesh for each part of its three models,
// and each tree in the one that suits how far from the camera it is (species.ts).
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { vegetationMaterial } from './materials.ts';
import { barkTexture, leafTexture } from './textures.ts';
import { seasonLook } from '../../sky/materials.ts';
import { SPECIES, SPRUCE_CROWN, TRUNK, speciesModels, type Species } from './species.ts';
import type { TreeInst } from './placement.ts';
import { TOUCH } from '../../device.ts';

/** How far (m) from the camera trees are drawn in full, and coarse; beyond that as one mesh. */
const NEAR = TOUCH ? 45 : 70, MID = TOUCH ? 130 : 220;
/** The shadows are drawn round the player (sky/Sky.tsx): farther off than this (m) trees throw none. */
const SHADOW = 110;
/** The camera may go this far (m) before the trees are gone through again. */
const STEP = 4;
/** A tree reaches at most this far (m) from its foot. */
const REACH = 26;

/** ?lod=off: every tree in full, for comparing. */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lod') === 'off';

/** Which trees (by place, [x, z] each) are drawn in full, coarse and as one mesh, seen from (x, z):
 *  sets `order` to their numbers in that order, the ones near enough to throw a shadow first among
 *  the coarse; gives how many of each. Pure. */
export function sortTrees(at: Float32Array, x: number, z: number, order: Uint16Array, near = NEAR, mid = MID, shadow = SHADOW): { near: number; shadow: number; mid: number } {
    const n = at.length / 2, counts = [0, 0, 0, 0];
    const ring = (k: number) => {
        const d = Math.hypot(at[k * 2]! - x, at[k * 2 + 1]! - z);
        return d < near ? 0 : d >= mid ? 3 : d < shadow ? 1 : 2;
    };
    for (let k = 0; k < n; k++) counts[ring(k)]++;
    const next = [0, counts[0], counts[0] + counts[1], counts[0] + counts[1] + counts[2]];
    for (let k = 0; k < n; k++) order[next[ring(k)]++] = k;
    return { near: counts[0], shadow: counts[1], mid: counts[1] + counts[2] };
}

const mats = {
    leaves: vegetationMaterial({ map: leafTexture, alphaTest: 0.45, doubleSided: true, ambient: 0.55, translucency: 1, sway: true, season: 'cards', see: 'vertex' }),
    solid: vegetationMaterial({ doubleSided: true, ambient: 0.6, translucency: 0.4, sway: true, see: { fold: SPRUCE_CROWN } }),
    bark: vegetationMaterial({ map: barkTexture, ambient: 0.6, see: { fold: TRUNK } }),
    low: vegetationMaterial({ ambient: 0.6, translucency: 0.4 }),
    /** the distant model of a tree that sheds its leaves */
    lowBroad: vegetationMaterial({ ambient: 0.6, translucency: 0.4, season: 'low' }),
};

/** One model's meshes for some of a species' trees: they share where the trees stand. */
class Stand {
    readonly meshes: InstancedMesh[];
    private matrix: InstancedBufferAttribute;
    private colour: InstancedBufferAttribute;
    /** the trees that throw a shadow: the first ones */
    private throwing = 0;

    constructor(most: number, parts: { geo: BufferGeometry; mat: Material; tinted: boolean; shadow: boolean }[], parent: Group) {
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
            let all = 0;
            im.onBeforeShadow = () => { all = im.count; im.count = this.throwing; };
            im.onAfterShadow = () => { im.count = all; };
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
            im.boundingSphere!.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + REACH;
        }
    }
}

type Eye = { x: number; z: number };
type Trees = {
    object: Group;
    dispose(): void;
};

/** Every tile's trees, and those the hand-made tiles place themselves: each sets which of its trees
 *  are drawn how, as seen from somewhere. */
const woods = new Set<(eye: Eye) => void>();
let turn = 0;

/** To call every frame: sees to the trees as seen from `eye`, some of the woods at a time (all of
 *  them in a dozen frames). */
export function fitTrees(eye: Eye, all = false) {
    const part = turn++ % 12;
    let k = 0;
    for (const fit of woods) if (all || k++ % 12 === part) fit(eye);
}

export function buildTrees(t: GenTile, trees: readonly TreeInst[]): Trees | null {
    if (!trees.length) return null;
    const models = speciesModels();
    const per = new Map<Species, TreeInst[]>();
    for (const it of trees) {
        if (!per.has(it.sp)) per.set(it.sp, []);
        per.get(it.sp)!.push(it);
    }

    const { minX, maxX, minZ, maxZ } = t.bounds;
    const object = new Group();
    object.name = 'trees';
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3(), up = new Vector3(0, 1, 0);
    const col = new Color();
    const kinds = SPECIES.filter((sp) => per.has(sp)).map((sp) => {
        const list = per.get(sp)!, n = list.length, md = models[sp];
        const at = new Float32Array(n * 2), matrices = new Float32Array(n * 16), colours = new Float32Array(n * 3);
        list.forEach((it, i) => {
            q.setFromAxisAngle(up, it.yaw);
            m.compose(p.set(it.x, it.y, it.z), q, sv.set(it.s, it.sy, it.s)).toArray(matrices, i * 16);
            col.setHSL(it.hsl[0], it.hsl[1], it.hsl[2]).toArray(colours, i * 3);
            at.set([it.x, it.z], i * 2);
        });
        const broad = sp !== 'spruce' && sp !== 'pine', leaf = md.crownKind === 'cards' ? mats.leaves : mats.solid;
        // bare twigs throw next to no shadow (and the shadow map can't tell them from leaves)
        const shadow = !(broad && seasonLook.value.x < 0.35);
        const stand = (trunk: BufferGeometry, crown: BufferGeometry) => new Stand(n, [
            { geo: trunk, mat: mats.bark, tinted: false, shadow: true }, { geo: crown, mat: leaf, tinted: true, shadow },
        ], object);
        return {
            at, matrices, colours, order: new Uint16Array(n),
            near: stand(md.trunk, md.crown), mid: stand(md.midTrunk, md.midCrown),
            low: new Stand(n, [{ geo: md.low, mat: broad ? mats.lowBroad : mats.low, tinted: true, shadow: false }], object),
        };
    });
    let far: boolean | null = null, lx = 0, lz = 0;
    const fit = ({ x, z }: Eye) => {
        const off = Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ)) > MID;
        if (off && far || far !== null && Math.hypot(x - lx, z - lz) < STEP) return;
        far = off; lx = x; lz = z;
        for (const k of kinds) {
            const c = OFF ? sortTrees(k.at, x, z, k.order, Infinity) : sortTrees(k.at, x, z, k.order), all = k.order.length;
            k.near.set(k.matrices, k.colours, k.order, 0, c.near, c.near);
            k.mid.set(k.matrices, k.colours, k.order, c.near, c.near + c.mid, c.shadow);
            k.low.set(k.matrices, k.colours, k.order, c.near + c.mid, all, 0);
        }
    };
    // until somebody looks: as from far away
    fit({ x: maxX + 2 * MID, z: maxZ });
    woods.add(fit);
    return { object, dispose: () => { woods.delete(fit); kinds.forEach((k) => [k.near, k.mid, k.low].forEach((s) => s.meshes.forEach((im) => im.dispose()))); } };
}
