// Trees of one tile, drawn from placeTrees (placement.ts: species, size, yaw and tint per tree,
// shared with the trunk colliders). One InstancedMesh per species and part; a per-tile LOD
// swaps to one-mesh models when the camera is far from the tile centre.
import { Color, Group, InstancedMesh, LOD, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { vegetationMaterial } from './materials.ts';
import { barkTexture, leafTexture } from './textures.ts';
import { seasonLook } from '../../sky/materials.ts';
import { SPECIES, speciesModels, type Species } from './species.ts';
import type { TreeInst } from './placement.ts';

/** Camera distance from the tile centre beyond which the cheap tree models are drawn. */
export const TREE_LOD_DISTANCE = 240;

const mats = {
    leaves: vegetationMaterial({ map: leafTexture, alphaTest: 0.45, doubleSided: true, ambient: 0.55, translucency: 1, sway: true, season: 'cards' }),
    solid: vegetationMaterial({ doubleSided: true, ambient: 0.6, translucency: 0.4, sway: true }),
    bark: vegetationMaterial({ map: barkTexture, ambient: 0.6 }),
    low: vegetationMaterial({ ambient: 0.6, translucency: 0.4 }),
    /** the distant model of a tree that sheds its leaves */
    lowBroad: vegetationMaterial({ ambient: 0.6, translucency: 0.4, season: 'low' }),
};

export function buildTrees(t: GenTile, trees: readonly TreeInst[]): { object: LOD; dispose(): void } | null {
    if (!trees.length) return null;
    const models = speciesModels();
    const per = new Map<Species, TreeInst[]>();
    for (const it of trees) {
        if (!per.has(it.sp)) per.set(it.sp, []);
        per.get(it.sp)!.push(it);
    }

    const cx = (t.bounds.minX + t.bounds.maxX) / 2, cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
    const near = new Group(), far = new Group();
    near.position.set(-cx, 0, -cz);
    far.position.set(-cx, 0, -cz);
    const meshes: InstancedMesh[] = [];
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sv = new Vector3(), up = new Vector3(0, 1, 0);
    const col = new Color();
    const make = (geo: BufferGeometry, mat: Material, list: TreeInst[], tinted: boolean, parent: Group) => {
        const im = new InstancedMesh(geo, mat, list.length);
        list.forEach((it, i) => {
            q.setFromAxisAngle(up, it.yaw);
            im.setMatrixAt(i, m.compose(p.set(it.x, it.y, it.z), q, sv.set(it.s, it.sy, it.s)));
            if (tinted) im.setColorAt(i, col.setHSL(it.hsl[0], it.hsl[1], it.hsl[2]));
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
        const broad = sp !== 'spruce' && sp !== 'pine';
        make(md.crown, md.crownKind === 'cards' ? mats.leaves : mats.solid, list, true, near);
        // bare twigs throw next to no shadow (and the shadow map can't tell them from leaves)
        if (broad && seasonLook.value.x < 0.35) for (const im of meshes.slice(-1)) im.castShadow = false;
        make(md.low, broad ? mats.lowBroad : mats.low, list, true, far);
    }
    const lod = new LOD();
    lod.name = 'trees';
    lod.position.set(cx, 0, cz);
    lod.addLevel(near, 0);
    lod.addLevel(far, TREE_LOD_DISTANCE);
    return { object: lod, dispose: () => meshes.forEach((im) => im.dispose()) };
}
