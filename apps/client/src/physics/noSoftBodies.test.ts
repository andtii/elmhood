import { beforeAll, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { noSoftBodies } from './noSoftBodies.ts';

beforeAll(async () => { await RAPIER.init(); });

/** Boxes falling on a floor, some made and some taken away on the way; what the world says of them all the time. */
function play(lean: boolean) {
    const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), said: string[] = [];
    if (lean) noSoftBodies(w);
    w.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.5, 20));
    const boxes: RAPIER.RigidBody[] = [], loose: RAPIER.Collider[] = [];
    for (let i = 0; i < 240; i++) {
        if (i % 20 === 0) {
            const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(i / 60 - 2, 4, 0.1 * i / 20));
            w.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 0.4, 0.4), b);
            boxes.push(b);
            loose.push(w.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 0.2, 0.2).setTranslation(8, 1, i / 10)));
        }
        if (i % 50 === 49) { w.removeRigidBody(boxes.shift()!); w.removeCollider(loose.shift()!, false); }
        w.step();
        if (i % 30 === 29) {
            const hit = w.castRay(new RAPIER.Ray({ x: 8, y: 5, z: 20 }, { x: 0, y: -1, z: 0 }), 10, true);
            said.push(JSON.stringify([w.bodies.len(), w.colliders.len(), w.colliders.getAll().map((c) => c.handle), boxes.map((b) => [b.translation(), b.numColliders(), b.collider(0)?.handle]), hit?.collider.handle, hit?.timeOfImpact]));
        }
    }
    w.free();
    return said;
}

it('a world without it knows the same bodies and colliders, moved the same', () => {
    const as = play(false);
    expect(play(true)).toEqual(as);
    expect(new Set(as).size).toBe(as.length);
});

it('World.step still ends with it: else this file does nothing', () => {
    const w = new RAPIER.World({ x: 0, y: 0, z: 0 });
    let asked = 0;
    w.mapNewSoftBodies = () => { asked++; };
    w.step();
    expect(asked).toBe(1);
    w.free();
});
