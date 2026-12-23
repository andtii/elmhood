import { expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { dropCollider } from './dropCollider.ts';
import { solidMesh } from './solidMesh.ts';

it('is solid without a copy of its triangles in the page, and goes away by its handle', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const h = solidMesh(world, RAPIER, { vertices: new Float32Array([-5, 1, -5, 5, 1, -5, 0, 1, 5]), indices: new Uint32Array([0, 1, 2]) });
    const down = () => { world.step(); return world.castRay(new RAPIER.Ray({ x: 0, y: 4, z: 0 }, { x: 0, y: -1, z: 0 }), 10, true)?.timeOfImpact ?? null; };
    expect(down()).toBeCloseTo(3);
    expect((world.getCollider(h) as unknown as { _shape: unknown })._shape).toBeNull();
    dropCollider(world, h);
    expect(down()).toBeNull();
    world.free();
});
