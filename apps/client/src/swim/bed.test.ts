import { type BatchedMesh, InstancedMesh, Matrix4, PerspectiveCamera } from 'three';
import { expect, it, vi } from 'vitest';
import { bed } from './bed.ts';
import { BATHS } from './places.ts';
import { findsBy } from './finds.ts';

vi.mock('../world/terrain.ts', () => ({ heightAt: (x: number) => x > 200 ? 0 : -2 }));
vi.mock('../world/light/state.ts', () => ({ waterAt: (x: number) => x > 200 ? null : 0 }));

it('keeps finds on the bed while the perch move, hides the patch on dry land and releases all meshes', () => {
    const patch = bed();
    const [first] = findsBy(BATHS[0]!.decks.at(-1)!);
    const { x, z } = first!;
    const part = (name: string) => patch.mesh.getObjectByName(name) as InstancedMesh;
    const before = new Matrix4(), after = new Matrix4();
    let released = 0;
    for (const mesh of patch.mesh.children as InstancedMesh[]) mesh.addEventListener('dispose', () => released++);
    try {
        patch.frame(x, -1, z, 0, 1 / 60, 0);
        const fish = part('perch');
        expect(fish.count).toBeGreaterThan(0);
        fish.getMatrixAt(0, before);
        const ground = part('boulders').instanceMatrix.version;
        patch.frame(x, -1, z, 0, 1 / 60, 1 / 60);
        fish.getMatrixAt(0, after);
        expect(after.equals(before)).toBe(false);
        expect(part('boulders').instanceMatrix.version).toBe(ground);
        const found = patch.mesh.getObjectByName('logs and finds') as BatchedMesh;
        for (const [i, f] of findsBy(BATHS[0]!.decks.at(-1)!).entries()) {
            expect(found.getVisibleAt(i)).toBe(true);
            found.getMatrixAt(i, before);
            expect(before.elements[12]).toBeCloseTo(f.x, 3);
            expect(before.elements[14]).toBeCloseTo(f.z, 3);
            expect(before.elements[13]).toBe(-2);
        }
        patch.frame(260, 1, 0, 0, 1 / 60, 1);
        expect(patch.mesh.children.some((m) => m.visible)).toBe(false);
    } finally { patch.dispose(); }
    expect(released).toBe(patch.mesh.children.length);
});

it('keeps the markings on the body and each species in one draw within its original triangle budget', () => {
    const patch = bed();
    try {
        for (const [name, budget] of [['perch', 604], ['pike', 640]] as const) {
            const parts = patch.mesh.children.filter((m) => m.name === name);
            expect(parts).toHaveLength(1);
            const { geometry, material } = parts[0] as InstancedMesh;
            expect(parts[0]!.castShadow).toBe(false);
            expect(Array.isArray(material)).toBe(false);
            const { position, flank } = geometry.attributes;
            expect(position.count / 3).toBeLessThanOrEqual(budget);
            expect(position.array.every(Number.isFinite)).toBe(true);
            expect(flank!.count).toBe(position.count);
            expect(new Set(flank!.array)).toEqual(new Set([0, 1]));
        }
    } finally { patch.dispose(); }
});

it('cuts the view at the fog limit and restores a find when the camera turns back without moving the diver', () => {
    const patch = bed();
    const { x, z } = findsBy(BATHS[0]!.decks.at(-1)!)[0]!;
    const batch = patch.mesh.getObjectByName('logs and finds') as BatchedMesh;
    const eye = new PerspectiveCamera(60, 1, 0.1, 15);
    eye.position.set(x, -1.9, z + 6);
    const frame = (far: number) => {
        eye.updateMatrixWorld(true);
        patch.frame(x, -1, z, 0, 1 / 60, 0, eye, far);
        return batch.getVisibleAt(0);
    };
    try {
        expect(frame(5)).toBe(false);
        expect(frame(7)).toBe(true);
        eye.rotation.y = Math.PI;
        expect(frame(7)).toBe(false);
        eye.rotation.y = 0;
        expect(frame(7)).toBe(true);
        eye.position.z += 30;
        expect(frame(15)).toBe(false);
        expect(patch.mesh.children.some((m) => m.visible)).toBe(false);
    } finally { patch.dispose(); }
});
