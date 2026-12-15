// The light ground's houses (houses.ts, houseBuild.ts) of every cell shown, in one mesh in the towns' building
// material (windows in the shader, lit at night): one draw for all of them, made again when a cell comes or goes
// (a few thousand vertices put together, as the roads are: roadBatch.ts).
import { BufferAttribute, BufferGeometry, Float16BufferAttribute, Mesh } from 'three';
import { buildingMaterial } from '../tileMeshes.ts';
import type { Packed } from '../packed.ts';

type Numbers = Packed['attributes'][string]['array'];

export class HouseBatch {
    readonly mesh: Mesh;
    private cells = new Map<string, Packed>();
    private dirty = false;

    constructor() {
        this.mesh = new Mesh(new BufferGeometry(), buildingMaterial);
        this.mesh.name = 'light houses';
        this.mesh.castShadow = this.mesh.receiveShadow = true;
        this.mesh.visible = false;
    }

    set(id: string, m: Packed | null) { if (m) this.cells.set(id, m); else this.cells.delete(id); this.dirty = true; }
    delete(id: string) { if (this.cells.delete(id)) this.dirty = true; }
    get triangles() { let t = 0; for (const m of this.cells.values()) t += (m.index?.length ?? 0) / 3; return t; }

    /** Once a frame: puts the cells' houses together when they have changed. */
    update() {
        if (!this.dirty) return;
        this.dirty = false;
        const all = [...this.cells.values()].filter((m) => m.index && m.attributes.position);
        const old = this.mesh.geometry;
        this.mesh.visible = all.length > 0;
        if (!all.length) { this.mesh.geometry = new BufferGeometry(); old.dispose(); return; }
        const g = new BufferGeometry();
        // every attribute the first cell has (the building material's: all cells have the same)
        for (const [name, a] of Object.entries(all[0]!.attributes)) {
            const n = all.reduce((s, m) => s + (m.attributes[name]?.array.length ?? 0), 0);
            const out = new (a.array.constructor as new (n: number) => Numbers)(n);
            let o = 0;
            for (const m of all) { const src = m.attributes[name]; if (src) { out.set(src.array as never, o); o += src.array.length; } }
            g.setAttribute(name, a.half ? new Float16BufferAttribute(out as Uint16Array, a.size, a.normalized) : new BufferAttribute(out, a.size, a.normalized));
        }
        let ni = 0;
        for (const m of all) ni += m.index!.length;
        const idx = new Uint32Array(ni);
        let v = 0, i = 0;
        for (const m of all) {
            const ix = m.index!;
            for (let k = 0; k < ix.length; k++) idx[i + k] = ix[k]! + v;
            v += m.attributes.position!.array.length / m.attributes.position!.size; i += ix.length;
        }
        g.setIndex(new BufferAttribute(idx, 1));
        g.computeBoundingSphere();
        this.mesh.geometry = g;
        old.dispose();
    }

    dispose() { this.mesh.geometry.dispose(); this.cells.clear(); }
}
