// People too far away for a figure of their own: all of them in two draw calls, a body and a
// head each, in the colours of their look.
import { CapsuleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, SphereGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { figureMaterial } from '../kuller/material.ts';
import { lookOf } from './looks.ts';

/** Vertex colour: white takes the instance's colour as it is, dark stays dark in any. */
function shaded(g: BufferGeometry, v: number): BufferGeometry {
    g.deleteAttribute('uv');
    g.setAttribute('color', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3));
    return g;
}

export class Pawns {
    private n = 0;
    private readonly body: InstancedMesh;
    private readonly head: InstancedMesh;
    private readonly jackets = new Map<number, Color>();
    private readonly skins = new Map<number, Color>();

    constructor(root: Group, private readonly cap: number) {
        // the Kuller figure's outline (kuller/figure.ts): a soft capsule on two short legs
        const body = mergeGeometries([
            shaded(new CapsuleGeometry(0.25, 0.55, 3, 8).translate(0, 0.72, 0), 1),
            shaded(new CylinderGeometry(0.17, 0.15, 0.4, 6).translate(0, 0.2, 0), 0.22),
        ])!;
        const head = shaded(new SphereGeometry(0.245, 8, 6).scale(1, 1.15, 0.95).translate(0, 1.47, 0), 1);
        const make = (g: BufferGeometry) => {
            const m = new InstancedMesh(g, figureMaterial, cap);
            m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
            m.setColorAt(0, new Color());
            root.add(m);
            return m;
        };
        this.body = make(body); this.head = make(head);
    }
    push(m: Matrix4, look: number) {
        if (this.n >= this.cap) return;
        let j = this.jackets.get(look), s = this.skins.get(look);
        if (!j || !s) {
            const l = lookOf(look);
            this.jackets.set(look, j = new Color(l.jacket));
            this.skins.set(look, s = new Color(l.skin).lerp(new Color(l.hat === 'none' ? l.hair : l.knit), 0.5));
        }
        this.body.setMatrixAt(this.n, m); this.head.setMatrixAt(this.n, m);
        this.body.setColorAt(this.n, j); this.head.setColorAt(this.n, s);
        this.n++;
    }
    flush() {
        for (const m of [this.body, this.head]) {
            m.count = this.n;
            m.instanceMatrix.needsUpdate = true;
            m.instanceColor!.needsUpdate = true;
        }
        this.n = 0;
    }
    dispose() { for (const m of [this.body, this.head]) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } }
}
