// Props for the emotes: a beer mug (Smörgul glass, Björkvit foam) and a little fart cloud.
import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { figureMaterial } from '../kuller/material.ts';
import { KULLER } from '../kuller/look.ts';

function coloured(geo: BufferGeometry, c: Color) {
    geo.deleteAttribute('uv');
    const n = geo.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    return geo;
}

/** A mug of beer, held at its handle: the hand bone is the origin, the mug stands in front of it. */
export function makeMug() {
    const beer = new Color(KULLER.smorgul), foam = new Color(KULLER.bjorkvit), glass = new Color('#d9a23a');
    const r = 0.055, h = 0.13, cz = -0.075; // the mug body sits in front of the hand (-z)
    const geo = mergeGeometries([
        coloured(new CylinderGeometry(r, r * 0.92, h, 14).translate(0, 0.02, cz), beer),
        coloured(new CylinderGeometry(r * 1.08, r * 1.05, 0.035, 14).translate(0, 0.02 + h / 2 + 0.01, cz), foam),
        coloured(new SphereGeometry(r * 0.75, 10, 6).scale(1, 0.45, 1).translate(0.01, 0.02 + h / 2 + 0.03, cz), foam),
        coloured(new TorusGeometry(0.036, 0.011, 6, 12).rotateY(Math.PI / 2).translate(0, 0.02, cz + r + 0.01), glass),
    ])!;
    const mesh = new Mesh(geo, figureMaterial);
    mesh.castShadow = true;
    return mesh;
}

/** A small greenish cloud that swells, rises and fades in about 1.8 s. update() is false when gone. */
export function makePuff(seed = 0) {
    const group = new Group();
    const geo = new SphereGeometry(0.12, 10, 7);
    const mat = new MeshBasicMaterial({ color: '#a7b86a', transparent: true, opacity: 0.6, depthWrite: false });
    const balls: { m: Mesh; x: number; y: number; z: number }[] = [];
    for (let i = 0; i < 6; i++) {
        const a = i * 2.4 + seed * 6;
        const m = new Mesh(geo, mat);
        const b = { m, x: 0.12 * Math.cos(a), y: 0.05 * Math.sin(a * 1.7), z: 0.1 * Math.sin(a) + 0.08 * (i % 2) };
        m.position.set(b.x, b.y, b.z);
        group.add(m);
        balls.push(b);
    }
    let age = 0;
    const LIFE = 1.8;
    return {
        group,
        update(dt: number) {
            age += dt;
            const f = Math.min(1, age / LIFE);
            const s = 0.5 + 1.3 * Math.sqrt(f);
            for (const b of balls) { b.m.position.set(b.x * s * 1.4, b.y + 0.35 * f, b.z * s * 1.4 + 0.25 * f); b.m.scale.setScalar(s); }
            mat.opacity = 0.6 * (1 - f) ** 1.5;
            return age < LIFE;
        },
        dispose() { geo.dispose(); mat.dispose(); },
    };
}
