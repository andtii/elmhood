// The light ground's roads (roads.ts) of every cell shown, in one mesh: one draw for all of them, made again
// when a cell comes or goes (a few thousand vertices put together: well under a millisecond). The bridges' decks
// are a second mesh, which throws a shadow (on the rails and the ground under them; a car on a deck is shadowed by
// it): a few hundred triangles, one more draw in the shadow map. The crosses at its level crossings and the give-way signs
// (countrySigns.ts) are a third, there only where one is near: they shine back at one's lamps (crossings/paint.ts).
import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three';
import { crossingPaint } from '../../crossings/paint.ts';
import { surfaceMaterial } from '../ground/materials.ts';
import type { RoadMesh, RoadParts } from './roads.ts';

export class RoadBatch {
    readonly mesh: Mesh;
    readonly decks: Mesh;
    readonly crosses: Mesh;
    private cells = new Map<string, RoadMesh>();
    private dirty = false;

    constructor() {
        this.mesh = new Mesh(new BufferGeometry(), surfaceMaterial);
        this.mesh.name = 'light roads';
        this.mesh.receiveShadow = true;
        this.mesh.visible = false;
        this.decks = new Mesh(new BufferGeometry(), surfaceMaterial);
        this.decks.name = 'light decks';
        this.decks.castShadow = true;
        this.decks.receiveShadow = true;
        this.decks.visible = false;
        this.crosses = new Mesh(new BufferGeometry(), crossingPaint());
        this.crosses.name = 'light crosses';
        this.crosses.castShadow = this.crosses.receiveShadow = true;
        this.crosses.visible = false;
    }

    set(id: string, m: RoadMesh | null) { if (m) this.cells.set(id, m); else this.cells.delete(id); this.dirty = true; }
    delete(id: string) { if (this.cells.delete(id)) this.dirty = true; }
    get triangles() { let t = 0; for (const m of this.cells.values()) t += (m.idx.length + (m.deck?.idx.length ?? 0) + (m.crosses?.idx.length ?? 0)) / 3; return t; }

    /** Once a frame: puts the cells' roads together when they have changed. */
    update() {
        if (!this.dirty) return;
        this.dirty = false;
        const cells = [...this.cells.values()];
        put(this.mesh, cells);
        put(this.decks, cells.flatMap((m) => (m.deck ? [m.deck] : [])));
        put(this.crosses, cells.flatMap((m) => (m.crosses ? [m.crosses] : [])));
    }

    dispose() { this.mesh.geometry.dispose(); this.decks.geometry.dispose(); this.crosses.geometry.dispose(); (this.crosses.material as Material).dispose(); this.cells.clear(); }
}

/** `parts` put together into `mesh`'s geometry (none: hidden). */
function put(mesh: Mesh, parts: RoadParts[]) {
    let nv = 0, ni = 0;
    for (const m of parts) { nv += m.pos.length / 3; ni += m.idx.length; }
    const old = mesh.geometry;
    mesh.visible = ni > 0;
    if (!ni) { mesh.geometry = new BufferGeometry(); old.dispose(); return; }
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), tuv = new Float32Array(nv * 2), srf = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const m of parts) {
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
    mesh.geometry = g;
    old.dispose();
}
