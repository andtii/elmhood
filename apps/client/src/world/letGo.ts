// The tiles' vertices are on the graphics card; the page needn't keep them too (a hundred
// megabytes in town, on a phone). After a lost WebGL context they are made anew (redraw.ts).
import type { BufferAttribute, Mesh, Object3D } from 'three';

type Numbers = { new (n: number): BufferAttribute['array'] };

function drop(this: BufferAttribute) {
    // (an empty one of the same kind: three goes by the kind, and by `count`, which stays)
    this.array = new (this.array.constructor as unknown as Numbers)(0);
}

/** Lets go of the vertices of the meshes under `root` once the graphics card has them: of those of
 *  which `keep` says 'all' nothing, 'shape' all but where they are (for a ray to hit). Only for
 *  geometry that its tile makes anew when it is loaded again, not yet drawn. */
export function letGo(root: Object3D, keep: (m: Mesh) => 'all' | 'shape' | 'nothing' = () => 'nothing') {
    root.traverse((o) => {
        const m = o as Mesh & { isInstancedMesh?: boolean };
        if (!m.isMesh || m.isInstancedMesh) return;
        const what = keep(m), g = m.geometry;
        if (what === 'all' || g.userData.keepVertices) return;
        if (!g.boundingSphere) g.computeBoundingSphere();
        for (const [name, a] of Object.entries(g.attributes) as [string, BufferAttribute][]) if (what === 'nothing' || name !== 'position') a.onUpload(drop);
        if (g.index && what === 'nothing') g.index.onUpload(drop);
    });
}
