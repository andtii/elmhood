import { beforeAll, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../../physics/loop.ts';
import { cameraWay, shoulderWay } from './groundRay.ts';

beforeAll(async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    // a hut whose corner is 0.1 m to the left of the way to the camera, 1 to 2.2 m behind the player; and a long wall beside it far off
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 2, 0.6).setTranslation(-0.7, 0, 1.6));
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 2, 20).setTranslation(20.45, 0, 0));
    world.step();
    sim.world = world as never;
});

it('a corner beside the way to the middle hides a shoulder, which the one look doesn\'t see', () => {
    const back = { x: 0, y: 0, z: 1 }, me = { x: 0, y: 0, z: 0 };
    expect(cameraWay(me, back, 4.5, true)).toBe(Infinity);
    expect(shoulderWay(me, back, 4.5, 0.3)).toBeCloseTo(1, 1);
    // a little round to the other side it is clear
    expect(shoulderWay(me, { x: Math.sin(0.15), y: 0, z: Math.cos(0.15) }, 4.5, 0.3)).toBe(Infinity);
});
it('a wall one walks close beside meets neither shoulder', () => {
    expect(shoulderWay({ x: 20, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, 4.5, 0.3)).toBe(Infinity);
});
