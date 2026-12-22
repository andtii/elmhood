// One part of many animals (a body, a head, a leg) in one draw call: pushed anew every frame, made
// larger when there are more than it has room for.
import { Color, InstancedMesh, Matrix4, type BufferGeometry, type Group, type Material } from 'three';

export const WHITE = new Color(1, 1, 1);
const tmp = new Matrix4();

export class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private mat: Material, private root: Group, cap: number, private shadow: boolean) { this.mesh = this.make(cap); }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, this.mat, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true;
        m.setColorAt(0, WHITE);
        this.root.add(m);
        return m;
    }
    push(mat: Matrix4, c: Color) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = this.make(old.instanceMatrix.count * 2);
            const oc = new Color();
            for (let i = 0; i < this.n; i++) {
                old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp);
                old.getColorAt(i, oc); this.mesh.setColorAt(i, oc);
            }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setColorAt(this.n, c);
        this.mesh.setMatrixAt(this.n++, mat);
    }
    flush() {
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
        this.n = 0;
    }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}
