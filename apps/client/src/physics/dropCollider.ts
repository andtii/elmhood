// Taking a collider away by its handle.
import type { World } from '@dimforge/rapier3d-compat';

/** Removes the collider `handle`, if it is still there (-1: none was made; no world yet: nothing to remove). */
export function dropCollider(world: World | null | undefined, handle: number) {
    const c = handle >= 0 ? world?.getCollider(handle) : null;
    if (c) world!.removeCollider(c, false);
}
