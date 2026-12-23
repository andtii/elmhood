// Something solid that stands still, from its triangles.
import type RAPIER from '@dimforge/rapier3d-compat';

export type Trimesh = { vertices: Float32Array; indices: Uint32Array };

/** Makes it solid and gives its collider's handle (dropCollider takes it away again). Rapier's collider keeps the shape it
 *  was made of in JavaScript too, beside the one it goes by itself: let go of, as nobody asks for it (17 MB in town). */
export function solidMesh(world: RAPIER.World, R: typeof RAPIER, t: Trimesh): number {
    const c = world.createCollider(R.ColliderDesc.trimesh(t.vertices, t.indices));
    c.clearShapeCache();
    return c.handle;
}
