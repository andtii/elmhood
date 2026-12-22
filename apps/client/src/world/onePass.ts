// Panes seen from both sides: three.js draws a see-through material with two sides twice, its far sides and then its near
// ones, and looks its shader up anew each time. A flat pane looks the same drawn once.
import { DoubleSide, type Material, type Mesh, type Object3D } from 'three';

/** The panes under `root` (see-through, two-sided, hiding nothing behind them) are drawn once each from now on. */
export function onePass(root: Object3D) {
    root.traverse((o) => {
        const m = (o as Mesh).material as Material | Material[] | undefined;
        for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.transparent && x.side === DoubleSide && !x.depthWrite) x.forceSinglePass = true;
    });
}
