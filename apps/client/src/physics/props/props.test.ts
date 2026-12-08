// Loose props in a real Rapier world: they rest asleep, a walking player pushes a bin, a running
// player kicks a ball well ahead, and things go back to sleep.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { PlayerBody } from '../playerBody.ts';
import { createProp, addProp, removeProp, touchProp, afterStep } from './registry.ts';
import type { PropKind } from './kinds.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

function setup(kind: PropKind, x: number) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
    world.step();
    const prop = createProp(RAPIER, world, { id: 1, kind, x, z: 0, yaw: 0 }, 0, '+0_+0');
    addProp(prop);
    const p = new PlayerBody(RAPIER, world);
    p.place(0, 0, 0);
    let t = 0;
    p.onTouch = (col, v) => { touchProp(col.handle, v, t); };
    const run = (ticks: number, wantX: number) => {
        for (let i = 0; i < ticks; i++) { world.step(); t += DT; p.step(DT, { x: wantX, z: 0, jump: false }); afterStep(prop, DT); }
    };
    return { world, prop, p, run, done: () => removeProp(prop) };
}

describe('loose props', () => {
    it('start asleep, standing on the ground', () => {
        const { world, prop, done } = setup('bin', 5);
        for (let i = 0; i < 30; i++) { world.step(); afterStep(prop, DT); }
        expect(prop.body.isSleeping()).toBe(true);
        expect(prop.body.translation().y).toBeCloseTo(0.54, 1);
        done();
    });

    it('a walking player pushes a wheelie bin along', () => {
        const { prop, run, p, done } = setup('bin', 2);
        run(15, 0);
        run(180, 3);
        expect(prop.body.translation().x).toBeGreaterThan(3);
        expect(p.curr.x).toBeLessThan(prop.body.translation().x);  // never through it
        done();
    });

    it('a running player kicks a ball well ahead, and it comes to rest and sleeps', () => {
        const { prop, run, p, done } = setup('ball', 3);
        run(15, 0);
        run(60, 7);
        const x = prop.body.translation().x;
        expect(x).toBeGreaterThan(8);
        expect(x - p.curr.x).toBeGreaterThan(2);   // flew ahead, not dribbled at the feet
        run(600, 0);
        expect(prop.body.translation().x).toBeGreaterThan(x);
        expect(prop.body.translation().y).toBeCloseTo(0.11, 1);
        expect(prop.body.isSleeping()).toBe(true);
        done();
    });

    it('a ball on a gentle slope comes to rest instead of creeping for ever', () => {
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        world.timestep = DT;
        const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.03); // ~2° down toward +x
        world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setRotation(tilt));
        world.step();
        const ball = createProp(RAPIER, world, { id: 2, kind: 'ball', x: 0, z: 0, yaw: 0 }, 0.02, '+0_+0');
        ball.body.wakeUp();
        ball.kickedAt = 0;
        let t = 0;
        while (t < 20 && !ball.body.isSleeping()) { world.step(); afterStep(ball, DT); t += DT; }
        expect(ball.body.isSleeping()).toBe(true);
        expect(t).toBeLessThan(12);
    });
});
