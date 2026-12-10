// What somebody has along: a dog on a lead, a pram, a small child. Built round the walker's own
// origin, facing -z, and hung on their figure; on their left or in front, so it stays on the pavement.
import { BoxGeometry, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { figureMaterial } from '../kuller/material.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { childLook } from './looks.ts';
import type { Along } from './plan.ts';

export type Company = { group: Object3D; update(dt: number, speed: number): void; dispose(): void };

function part(g: BufferGeometry, colour: Color | string): BufferGeometry {
    g.deleteAttribute('uv');
    const c = new Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    return g;
}
/** A thin rod from a to b. */
function rod(a: Vector3, b: Vector3, r: number): BufferGeometry {
    const d = b.clone().sub(a), l = d.length();
    return new CylinderGeometry(r, r, l, 5).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
function mesh(parts: BufferGeometry[]): Mesh {
    // capsules come with other index types than boxes: the same for all
    const m = new Mesh(mergeGeometries(parts.map((p) => p.toNonIndexed()))!, figureMaterial);
    for (const p of parts) p.dispose();
    m.castShadow = true;
    return m;
}

const COATS = ['#8a5a3b', '#e2c9a0', '#3a322e', '#c98b4a', '#d9d4cc'];

function makeDog(seed: number): Company {
    const fur = new Color(COATS[seed % COATS.length]), dark = fur.clone().multiplyScalar(0.65), size = 0.75 + ((seed >> 3) % 5) * 0.12;
    const body = mesh([
        part(new CapsuleGeometry(0.13, 0.32, 3, 8).rotateX(Math.PI / 2).translate(0, 0.33, 0), fur),
        part(new SphereGeometry(0.125, 10, 8).translate(0, 0.5, -0.27), fur),
        part(new SphereGeometry(0.06, 8, 6).scale(1, 0.8, 1.2).translate(0, 0.47, -0.39), fur.clone().lerp(new Color('#F6EFE4'), 0.4)),
        part(new SphereGeometry(0.025, 6, 5).translate(0, 0.49, -0.46), '#2E3A5C'),
        ...[-1, 1].flatMap((s) => [
            part(new SphereGeometry(0.018, 6, 5).translate(s * 0.055, 0.54, -0.375), '#2E3A5C'),
            part(new SphereGeometry(0.06, 8, 6).scale(0.6, 1.2, 0.4).rotateZ(s * 0.5).translate(s * 0.1, 0.59, -0.24), dark),
        ]),
        part(new CapsuleGeometry(0.03, 0.14, 2, 6).rotateX(-0.7).translate(0, 0.45, 0.28), fur),
    ]);
    const pair = () => mesh([-1, 1].map((s) => part(new BoxGeometry(0.06, 0.24, 0.06).translate(s * 0.07, -0.11, 0), dark)));
    const fore = pair(), hind = pair();
    fore.position.set(0, 0.23, -0.15); hind.position.set(0, 0.23, 0.15);
    const dog = new Group();
    dog.add(body, fore, hind);
    dog.scale.setScalar(size);
    dog.position.set(-0.45, 0, -0.75);
    // the lead: from the left hand to the collar
    const lead = mesh([part(rod(new Vector3(-0.34, 0.72, -0.03), new Vector3(-0.45, 0.42 * size, -0.75 - 0.2 * size), 0.008), '#7a2f2a')]);
    const group = new Group();
    group.add(dog, lead);
    let t = seed % 7, v = 0;
    return {
        group,
        update(dt, speed) {
            v += (speed - v) * Math.min(1, dt * 6);
            t += dt * (3 + v * 5);
            const sw = Math.min(1, v / 1.2);
            fore.rotation.x = Math.sin(t) * 0.6 * sw; hind.rotation.x = -Math.sin(t) * 0.6 * sw;
            body.position.y = Math.abs(Math.sin(t)) * 0.02 * sw;
            body.rotation.y = v < 0.2 ? Math.sin(t * 0.4) * 0.12 : 0;
        },
        dispose() { for (const m of [body, fore, hind, lead]) m.geometry.dispose(); },
    };
}

const HOODS = ['#2E3A5C', '#6f7f6a', '#7c4a4a', '#4a4a4f'];

function makePram(seed: number): Company {
    const hood = new Color(HOODS[seed % HOODS.length]), steel = '#9aa0a6';
    const wheels = [-1, 1].flatMap((x) => [-1, 1].map((z) => part(new TorusGeometry(0.11, 0.03, 5, 10).rotateY(Math.PI / 2).translate(x * 0.2, 0.14, -0.72 + z * 0.24), '#26304A')));
    const group = mesh([
        ...wheels,
        part(new BoxGeometry(0.38, 0.26, 0.66).translate(0, 0.62, -0.72), hood),
        part(new SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 0.9, 0.85).translate(0, 0.74, -0.83), hood.clone().multiplyScalar(0.8)),
        part(new BoxGeometry(0.34, 0.06, 0.3).translate(0, 0.75, -0.57), '#F6EFE4'),
        ...[-1, 1].flatMap((s) => [
            part(rod(new Vector3(s * 0.19, 0.95, -0.18), new Vector3(s * 0.19, 0.16, -0.94), 0.014), steel),
            part(rod(new Vector3(s * 0.19, 0.5, -0.5), new Vector3(s * 0.19, 0.16, -0.48), 0.014), steel),
        ]),
        part(rod(new Vector3(-0.2, 0.95, -0.18), new Vector3(0.2, 0.95, -0.18), 0.02), '#26304A'),
    ]);
    return { group, update() {}, dispose() { group.geometry.dispose(); } };
}

function makeChild(seed: number): Company {
    const a = makeKullerAvatar(childLook(seed), undefined, (seed % 100) / 100, true);
    a.group.position.set(-0.55, 0, 0.05);
    a.group.scale.setScalar(0.8);
    const group = new Group();
    group.add(a.group);
    return { group, update: (dt, speed) => a.update(dt, speed, speed > 0 ? 'walk' : 'idle', 0), dispose: () => a.dispose() };
}

export function makeCompany(kind: Along, seed: number): Company {
    return kind === 'dog' ? makeDog(seed) : kind === 'pram' ? makePram(seed) : makeChild(seed);
}
