// A small round Kuller dog for the dog walkers: one merged body (with head, ears and tail) and
// two leg pairs that swing when it trots. Vertex colours and the shared figure material.
import { BufferGeometry, CapsuleGeometry, Color, Float32BufferAttribute, Group, Mesh, SphereGeometry, BoxGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { figureMaterial } from '../kuller/material.ts';

function paint(g: BufferGeometry, c: Color) {
    const g2 = g.index ? g.toNonIndexed() : g;
    const n = g2.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g2.setAttribute('color', new Float32BufferAttribute(col, 3));
    g2.deleteAttribute('uv');
    return g2;
}

export type Dog = { group: Group; update(dt: number, speed: number): void; dispose(): void };

export function makeDog(coat: string): Dog {
    const fur = new Color(coat), dark = new Color('#2E3A5C'), ear = fur.clone().multiplyScalar(0.7);
    const body = paint(new CapsuleGeometry(0.14, 0.32, 4, 10).rotateX(Math.PI / 2).translate(0, 0.32, 0), fur);
    const head = paint(new SphereGeometry(0.13, 12, 9).translate(0, 0.5, -0.27), fur);
    const snout = paint(new SphereGeometry(0.06, 8, 6).scale(1, 0.8, 1.2).translate(0, 0.47, -0.39), fur.clone().lerp(new Color('#F6EFE4'), 0.4));
    const nose = paint(new SphereGeometry(0.025, 6, 5).translate(0, 0.49, -0.46), dark);
    const eyes = [-1, 1].map((s) => paint(new SphereGeometry(0.018, 6, 5).translate(s * 0.055, 0.54, -0.38), dark));
    const ears = [-1, 1].map((s) => paint(new SphereGeometry(0.06, 8, 6).scale(0.6, 1.2, 0.4).rotateZ(s * 0.5).translate(s * 0.1, 0.6, -0.24), ear));
    const tail = paint(new CapsuleGeometry(0.03, 0.14, 3, 6).rotateX(-0.7).translate(0, 0.44, 0.3), fur);
    const geo = mergeGeometries([body, head, snout, nose, ...eyes, ...ears, tail], false)!;
    const legGeo = mergeGeometries([-1, 1].map((s) => paint(new BoxGeometry(0.06, 0.22, 0.06).translate(s * 0.07, -0.11, 0), ear)), false)!;
    const g = new Group();
    const torso = new Mesh(geo, figureMaterial);
    const front = new Mesh(legGeo, figureMaterial), back = new Mesh(legGeo, figureMaterial);
    front.position.set(0, 0.24, -0.16); back.position.set(0, 0.24, 0.16);
    for (const m of [torso, front, back]) { m.castShadow = true; g.add(m); }
    let t = 0, v = 0;
    return {
        group: g,
        update(dt, speed) {
            v += (speed - v) * Math.min(1, dt * 6);
            t += dt * (4 + v * 5);
            const sw = Math.min(1, v / 1.2);
            front.rotation.x = Math.sin(t) * 0.6 * sw; back.rotation.x = -Math.sin(t) * 0.6 * sw;
            torso.position.y = Math.abs(Math.sin(t)) * 0.03 * sw;
            torso.rotation.z = Math.sin(t * 0.5) * 0.02;
        },
        dispose() { geo.dispose(); legGeo.dispose(); },
    };
}
