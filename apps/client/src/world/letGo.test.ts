import { test, expect } from 'vitest';
import { BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import { letGo } from './letGo.ts';

/** What three.js does when it has put an attribute on the graphics card. */
const upload = (g: BufferGeometry) => { for (const a of [g.index!, ...Object.values(g.attributes)] as BufferAttribute[]) a.onUploadCallback(); };
const left = (g: BufferGeometry) => [g.index!, ...Object.values(g.attributes)].reduce((n, a) => n + a.array.length, 0);
const ray = () => new Raycaster(new Vector3(0.1, 0.2, 5), new Vector3(0, 0, -1));
const box = () => new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial());

test('keeps no vertices once the graphics card has them, but what three.js goes by', () => {
    const root = new Group(), m = box(), g = m.geometry;
    root.add(m);
    letGo(root);
    expect(left(g)).toBeGreaterThan(0);      // not drawn yet
    const count = g.index!.count, type = g.attributes.position.array.constructor;
    upload(g);
    expect(left(g)).toBe(0);
    expect(g.index!.count).toBe(count);
    expect(g.attributes.position.count).toBe(24);
    expect(g.attributes.position.array.constructor).toBe(type);
    expect(g.boundingSphere!.radius).toBeCloseTo(Math.sqrt(3));
});

test('a ray still hits what kept its shape', () => {
    const m = box();
    letGo(m, () => 'shape');
    upload(m.geometry);
    expect(m.geometry.attributes.normal.array.length).toBe(0);
    const hit = ray().intersectObject(m)[0];
    expect(hit.distance).toBeCloseTo(4);
    expect(hit.face!.normal.z).toBe(1);
});

test('leaves alone what is to be kept and what tiles share', () => {
    const kept = box(), shared = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2);
    const root = new Group();
    root.add(kept, shared);
    letGo(root, (m) => (m === kept ? 'all' : 'nothing'));
    const n = [kept, shared].map((m) => left(m.geometry));
    for (const m of [kept, shared]) upload(m.geometry);
    expect([kept, shared].map((m) => left(m.geometry))).toEqual(n);
});
