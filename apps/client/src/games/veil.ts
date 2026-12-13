// A figure left out of my picture while it stands in the way of a table's camera (sight.ts): its
// meshes write nothing but still throw their shadow, so nobody's shadow goes with them. Called each
// frame after the figure is updated, which shows its tags and may put new things on it.
import { Mesh, MeshBasicMaterial, Sprite, type Material, type Object3D } from 'three';

const unseen = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
const own = new WeakMap<Mesh, Material | Material[]>();

export function veil(figure: Object3D, what: '' | 'tag' | 'all', was: '' | 'tag' | 'all') {
    if (!what && !was) return;
    figure.traverse((o) => {
        if (o instanceof Sprite) { if (what) o.visible = false; return; }
        if (!(o instanceof Mesh)) return;
        if (what === 'all') { if (o.material !== unseen) { own.set(o, o.material); o.material = unseen; } }
        else if (o.material === unseen) o.material = own.get(o)!;
    });
}
