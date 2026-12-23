// A packed model (pack.ts) fetched and made ready to use, for the games behind a portal.
import { BufferAttribute, Matrix4, type Group, type Mesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** The files hold places as small whole numbers with a scale beside them: made into metres again, so a part can be
 *  used by its points alone, wherever it is put. */
export function inMetres(g: Group): Group {
    const done = new Set<unknown>(), one = new Matrix4();
    g.traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        const p = m.geometry.getAttribute('position') as BufferAttribute, a = new Float32Array(p.count * 3);
        if (!done.has(m.geometry)) { done.add(m.geometry); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i); } m.geometry.setAttribute('position', new BufferAttribute(a, 3)); m.geometry.applyMatrix4(m.matrix); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
        one.decompose(m.position, m.quaternion, m.scale); m.updateMatrix();
    });
    g.updateMatrixWorld(true); return g;
}
/** The model at `url`, in metres. */
export async function loadModel(url: string): Promise<Group> { const g = (await new GLTFLoader().loadAsync(url)).scene; g.updateMatrixWorld(true); return inMetres(g); }
