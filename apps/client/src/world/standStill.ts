// three.js works out where everything stands anew for every picture, what has never moved too. A
// generated tile stands where it was built: its matrices are made once. So does hand-made content, but for what moves.
import { Matrix4, Object3D } from 'three';

/** To call when all of `root` is in place, and `root` itself where the world's middle is: three.js
 *  doesn't go through it again. Nothing in it may move after this, nor anything new come into it;
 *  what is shown, how many and from how near may change as before. */
export function standStill(root: Object3D) {
    root.updateMatrixWorld(true);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
    root.updateMatrixWorld = () => {};
}

const now = new Matrix4();

/** As `standStill`, for hand-made content (Tile.tsx): it comes a part at a time, and a few things in it move (a clock's
 *  hands). All of `root` is placed when something comes into it or goes. What `look`, which this returns, finds moved
 *  is placed for every picture from then on, with all that is in it: call it a few times a second. */
export function standStillUnlessMoved(root: Object3D): () => void {
    let changed = true;
    const come = () => { changed = true; };
    const still = new Set<Object3D>(), moving = new Set<Object3D>(), here = new Set<Object3D>();
    const settle = (o: Object3D) => {
        // (one its maker places by hand is let be)
        if (still.has(o) || (o.matrixAutoUpdate && !moving.has(o))) { still.add(o); o.updateMatrix(); o.matrixAutoUpdate = false; }
        // (three.js adds the same listener once)
        o.addEventListener('childadded', come);
        o.addEventListener('childremoved', come);
        for (const c of o.children) settle(c);
    };
    root.updateMatrixWorld = () => {
        if (changed) {
            changed = false;
            root.traverse((o) => { here.add(o); });
            for (const l of [still, moving]) for (const o of l) if (!here.has(o)) l.delete(o);
            here.clear();
            settle(root);
            Object3D.prototype.updateMatrixWorld.call(root, true);
        } else for (const o of moving) o.updateMatrixWorld();
    };
    return () => {
        for (const o of still) if (!now.compose(o.position, o.quaternion, o.scale).equals(o.matrix)) {
            still.delete(o);
            moving.add(o);
            o.matrixAutoUpdate = true;
        }
    };
}
