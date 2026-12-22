import { BoxGeometry, InstancedMesh, MeshBasicMaterial } from 'three';
import { expect, test } from 'vitest';
import { firstThrow } from './nearShadows.ts';

test('only the first ones are there while the shadows are drawn, and all of them after', () => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 9);
    let n = 2;
    firstThrow(mesh, () => n);
    const shadow = () => { (mesh.onBeforeShadow as () => void)(); const c = mesh.count; (mesh.onAfterShadow as () => void)(); return c; };
    mesh.count = 5;
    expect(shadow()).toBe(2);
    expect(mesh.count).toBe(5);
    n = 0;
    expect(shadow()).toBe(0);
    n = 9;
    expect(shadow()).toBe(5);
    expect(mesh.count).toBe(5);
});
