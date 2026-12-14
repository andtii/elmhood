// The light ground's roads (roads.ts) of every cell shown, in one mesh: one draw for all of them, made again
// when a cell comes or goes (a few thousand vertices put together: well under a millisecond).
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { surfaceMaterial } from '../ground/materials.ts';
import type { RoadMesh } from './roads.ts';

export class RoadBatch {
    readonly mesh: Mesh;
    private cells = new Map<string, RoadMesh>();
    private dirty = false;

    constructor() {
        this.mesh = new Mesh(new BufferGeometry(), surfaceMaterial);
        this.mesh.name = 'light roads';
        this.mesh.receiveShadow = true;
        this.mesh.visible = false;
    }

    set(id: string, m: RoadMesh | null) { if (m) this.cells.set(id, m); else this.cells.delete(id); this.dirty = true; }
    delete(id: string) { if (this.cells.delete(id)) this.dirty = true; }
    get triangles() { let t = 0; for (const m of this.cells.values()) t += m.idx.length / 3; return t; }

    /** Once a frame: puts the cells' roads together when they have changed. */
    update() {
        if (!this.dirty) return;
        this.dirty = false;
        let nv = 0, ni = 0;
        for (const m of this.cells.values()) { nv += m.pos.length / 3; ni += m.idx.length; }
        const old = this.mesh.geometry;
        this.mesh.visible = ni > 0;
        if (!ni) { this.mesh.geometry = new BufferGeometry(); old.dispose(); return; }
        const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), tuv = new Float32Array(nv * 2), srf = new Float32Array(nv * 3), idx = new Uint32Array(ni);
        let v = 0, i = 0;
        for (const m of this.cells.values()) {
            pos.set(m.pos, v * 3); nrm.set(m.nrm, v * 3); col.set(m.col, v * 3); tuv.set(m.tuv, v * 2); srf.set(m.srf, v * 3);
            for (let k = 0; k < m.idx.length; k++) idx[i + k] = m.idx[k]! + v;
            v += m.pos.length / 3; i += m.idx.length;
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(pos, 3));
        g.setAttribute('normal', new BufferAttribute(nrm, 3));
        g.setAttribute('color', new BufferAttribute(col, 3));
        g.setAttribute('tuv', new BufferAttribute(tuv, 2));
        g.setAttribute('surf', new BufferAttribute(srf, 3));
        g.setIndex(new BufferAttribute(idx, 1));
        g.computeBoundingSphere();
        this.mesh.geometry = g;
        old.dispose();
    }

    dispose() { this.mesh.geometry.dispose(); this.cells.clear(); }
}
