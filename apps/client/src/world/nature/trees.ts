// Trees of one tile: species, size, yaw and tint are derived deterministically from the
// position and the pipeline's hint (species mix). One InstancedMesh per species and part;
// a per-tile LOD swaps to one-mesh models when the camera is far from the tile centre.
import { Color, Group, InstancedMesh, LOD, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { vegetationMaterial } from './materials.ts';
import { barkTexture, leafTexture } from './textures.ts';
import { SPECIES, speciesModels, type Species } from './species.ts';
import { hashXZ, rng } from './rand.ts';

/** Camera distance from the tile centre beyond which the cheap tree models are drawn. */
export const TREE_LOD_DISTANCE = 240;

const mats = {
    leaves: vegetationMaterial({ map: leafTexture, alphaTest: 0.45, doubleSided: true, ambient: 0.55, translucency: 1 }),
    solid: vegetationMaterial({ doubleSided: true, ambient: 0.6, translucency: 0.4 }),
    bark: vegetationMaterial({ map: barkTexture, ambient: 0.6 }),
    low: vegetationMaterial({ ambient: 0.6, translucency: 0.4 }),
};

// species mix per hint: [linden, maple, birch, spruce, pine] weights
const MIX: Record<string, number[]> = {
    f: [0.05, 0.05, 0.2, 0.45, 0.25],   // Småland mixed forest: mostly spruce and pine, birch
    fn: [0, 0, 0.05, 0.55, 0.4],
    fb: [0.25, 0.3, 0.45, 0, 0],
    t: [0.45, 0.3, 0.2, 0.03, 0.02],    // mapped town trees: linden / maple avenues, birches
    tb: [0.5, 0.3, 0.2, 0, 0],
    tn: [0, 0, 0, 0.6, 0.4],
    g: [0.3, 0.2, 0.3, 0.12, 0.08],     // gardens
    p: [0.4, 0.3, 0.25, 0.05, 0],       // parks
};

// tint ranges per species (sRGB HSL), multiplied with texture / vertex colours
const TINT: Record<Species, { h: [number, number]; s: [number, number]; l: [number, number] }> = {
    linden: { h: [0.19, 0.25], s: [0.3, 0.5], l: [0.6, 0.76] },
    maple: { h: [0.21, 0.28], s: [0.28, 0.48], l: [0.56, 0.72] },
    birch: { h: [0.16, 0.22], s: [0.35, 0.55], l: [0.66, 0.8] },
    spruce: { h: [0.3, 0.4], s: [0.1, 0.3], l: [0.75, 0.95] },
    pine: { h: [0.2, 0.3], s: [0.1, 0.3], l: [0.78, 0.95] },
};

type Inst = { x: number; y: number; z: number; yaw: number; s: number; sy: number; col: Color };

export function buildTrees(t: GenTile): { object: LOD; dispose(): void } | null {
    if (!t.trees.length) return null;
    const g = t.terrain[0];
    const models = speciesModels();
    const per = new Map<Species, Inst[]>();
    for (const [x, z, sc, hint = 'g'] of t.trees) {
        const r = rng(hashXZ(x, z, 1));
        const w = MIX[hint] ?? MIX.g;
        let u = r() * w.reduce((a, b) => a + b, 0), k = 0;
        while (k < w.length - 1 && u >= w[k]) u -= w[k++];
        const sp = SPECIES[k];
        const tint = TINT[sp];
        const lerp = (a: [number, number]) => a[0] + (a[1] - a[0]) * r();
        // forest trees: taller, from the pipeline's scale; town trees: as mapped
        const forest = hint[0] === 'f';
        const s = sc * (forest ? 1.05 : 1) * (0.85 + r() * 0.3);
        const inst: Inst = {
            x, z, y: sampleGrid(g, x, z) - 0.1, yaw: r() * Math.PI * 2, s, sy: s * (0.9 + r() * 0.2),
            col: new Color().setHSL(lerp(tint.h), lerp(tint.s), lerp(tint.l)),
        };
        if (!per.has(sp)) per.set(sp, []);
        per.get(sp)!.push(inst);
    }

    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const near = new Group(), far = new Group();
    near.position.set(-cx, 0, -cz);
    far.position.set(-cx, 0, -cz);
    const meshes: InstancedMesh[] = [];
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3(), up = new Vector3(0, 1, 0);
    const make = (geo: BufferGeometry, mat: Material, list: Inst[], tinted: boolean, parent: Group) => {
        const im = new InstancedMesh(geo, mat, list.length);
        list.forEach((it, i) => {
            q.setFromAxisAngle(up, it.yaw);
            im.setMatrixAt(i, m.compose(p.set(it.x, it.y, it.z), q, sv.set(it.s, it.sy, it.s)));
            if (tinted) im.setColorAt(i, it.col);
        });
        im.castShadow = true;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        parent.add(im);
        meshes.push(im);
    };
    for (const sp of SPECIES) {
        const list = per.get(sp);
        if (!list) continue;
        const md = models[sp];
        make(md.trunk, mats.bark, list, false, near);
        make(md.crown, md.crownKind === 'cards' ? mats.leaves : mats.solid, list, true, near);
        make(md.low, mats.low, list, true, far);
    }
    const lod = new LOD();
    lod.name = 'trees';
    lod.position.set(cx, 0, cz);
    lod.addLevel(near, 0);
    lod.addLevel(far, TREE_LOD_DISTANCE);
    return { object: lod, dispose: () => meshes.forEach((im) => im.dispose()) };
}
