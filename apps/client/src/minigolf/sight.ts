// What stands between two places of a hole as it is drawn: for the camera (view.ts) and for the checks (holes/check.ts).
import * as T from 'three';

const ray = new T.Raycaster(), d = new T.Vector3();
/** Not in the way: what flies about, what isn't shown, and what the look has said the ball goes through. */
const open = (o: T.Object3D | null): boolean => !!o && (o.name === 'fx' || !!o.userData.through || !o.visible || open(o.parent));

/** The first thing between `a` and `b`; one sees through glass, `glass`: that counts too. */
export function between(root: T.Object3D | T.Object3D[], a: T.Vector3, b: T.Vector3, glass = false): T.Intersection | null {
    d.copy(b).sub(a);
    const l = d.length();
    if (l < 1e-6) return null;
    ray.set(a, d.divideScalar(l)); ray.far = l;
    return ray.intersectObjects(Array.isArray(root) ? root : [root], true).find((q) => !open(q.object) && (glass || q.object.name !== 'glass')) ?? null;
}
