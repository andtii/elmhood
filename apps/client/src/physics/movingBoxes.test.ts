// Boxes that move as one against a real Rapier world and the real player body, in the game's tick order.
import { beforeAll, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4 } from 'three';
import { MovingBoxes } from './movingBoxes.ts';
import { PlayerBody } from './playerBody.ts';
import { carrierOf } from './carriers.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

it('carries whoever stands on its floor, turning too, and takes everything away with it', () => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), m = new Matrix4();
    const b = new MovingBoxes(RAPIER, world, m);
    const { floor } = b.floor(1.5, 0.1, 4, 0, 0.9, 0);
    const wall = b.box(0.1, 1, 4, 1.6, 2, 0), p = new PlayerBody(RAPIER, world);
    p.place(0, 1, -2);
    // standing half a second, 6 m/s towards -z, then round a bend to the left
    let z = 0, yaw = 0;
    for (let i = -30; i < 180; i++) {
        if (i >= 0) z -= 6 * DT;
        if (i > 90) yaw += 0.2 * DT;
        b.move(m.makeRotationY(yaw).setPosition(0, 0, z), DT, false);
        world.step();
        p.step(DT, { x: 0, z: 0, jump: false });
    }
    const l = { x: p.curr.x, z: p.curr.z - z };
    expect(l.x * Math.cos(yaw) - l.z * Math.sin(yaw)).toBeCloseTo(0, 1);
    expect(l.x * Math.sin(yaw) + l.z * Math.cos(yaw)).toBeCloseTo(-2, 1);
    expect(p.curr.y).toBeCloseTo(1, 1);
    const w = wall.translation();
    expect(w.x).toBeCloseTo(1.6 * Math.cos(yaw), 3);
    expect(w.z).toBeCloseTo(z - 1.6 * Math.sin(yaw), 3);
    const n = world.colliders.len(), h = floor.handle;
    b.dispose();
    expect(world.colliders.len()).toBe(n - 2);
    expect(carrierOf(h)).toBeFalsy();
});
