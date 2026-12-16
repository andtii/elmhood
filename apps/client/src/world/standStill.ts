// three.js works out where everything stands anew for every picture, what has never moved too. A
// generated tile stands where it was built: its matrices are made once.
import type { Object3D } from 'three';

/** To call when all of `root` is in place, and `root` itself where the world's middle is: three.js
 *  doesn't go through it again. Nothing in it may move after this, nor anything new come into it;
 *  what is shown, how many and from how near may change as before. */
export function standStill(root: Object3D) {
    root.updateMatrixWorld(true);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
    root.updateMatrixWorld = () => {};
}
