import { expect, it } from 'vitest';
import { Group, Matrix4, Vector3, type InstancedMesh } from 'three';
import { Dogs, dogGoes, meets, newDog } from './dogs.ts';

const run = (d: ReturnType<typeof newDog>, s: number, speed: number, each?: () => void) => { for (let t = 0; t < s; t += 1 / 60) { dogGoes(d, 1 / 60, speed); each?.(); } };

it('puts its nose down when they stop, looks up now and then, sits when it takes long, and goes on when they do', () => {
    const d = newDog(12);
    run(d, 3, 1.2);
    expect([d.low < 0.05, d.sit < 0.05]).toEqual([true, true]);
    let low = 0, up = 0;
    run(d, 8, 0, () => { if (d.low > 0.9) low++; else if (d.low < 0.1) up++; });
    expect(low).toBeGreaterThan(120); expect(up).toBeGreaterThan(20);
    run(d, 4, 0);
    expect(d.sit).toBeGreaterThan(0.95); expect(d.low).toBeLessThan(0.05);
    run(d, 1.2, 1.2);
    expect(d.sit).toBeLessThan(0.05); expect(d.v).toBeGreaterThan(1.1);
});

it('is drawn in four parts, however many there are; its nose reaches down towards the ground, not into it', () => {
    const root = new Group(), dogs = new Dogs(root, 2), d = newDog(0);
    for (const low of [0, 1]) {
        d.low = low; d.look = 0;
        for (let i = 0; i < 5; i++) dogs.walks(d, new Matrix4(), -0.45, 0, -0.75, 0, 5, 0);
        dogs.flush();
        const meshes = root.children as InstancedMesh[];
        expect(meshes.length).toBe(4);
        const head = meshes.find((m) => m.geometry.attributes.position!.count > 0 && m === meshes[1])!, at = new Matrix4(), v = new Vector3();
        head.getMatrixAt(0, at);
        let least = 9;
        for (let i = 0; i < head.geometry.attributes.position!.count; i++) least = Math.min(least, v.fromBufferAttribute(head.geometry.attributes.position!, i).applyMatrix4(at).y);
        if (low) { expect(least).toBeGreaterThan(0.02); expect(least).toBeLessThan(0.16); } else expect(least).toBeGreaterThan(0.25);
    }
});

it('greets another dog: head up and to it, the tail going, for a moment, and not again at once', () => {
    const d = newDog(12);
    run(d, 5, 0);
    meets(d, 0.9);
    run(d, 1.2, 0);
    expect(d.look).toBeGreaterThan(0.8); expect(d.low).toBeLessThan(0.05); expect(d.wags).toBeGreaterThan(0.95);
    run(d, 6, 1.2, () => meets(d, 0.9));
    expect(d.wags).toBeLessThan(0.05);
    run(d, 30, 1.2); meets(d, -0.5); run(d, 1, 1.2);
    expect(d.look).toBeLessThan(-0.4);
});
