// Kinematic capsules for things that move by their own rules (players, deer, boar, commuters):
// the set follows what it is given each tick, reports movers near the player, and in a real
// world the player bumps into a deer and a commuter and a ball bounces off a boar.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { CapsuleSet } from './capsules.ts';
import { feed, feedPush, feeds } from './feeds.ts';
import { pool, gather, addMoverSource } from './movers.ts';
import { PlayerBody, RADIUS, HEIGHT } from './playerBody.ts';
import { CROWD } from './crowd.ts';
import { createProp, addProp, removeProp, afterStep } from './props/registry.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

function flatWorld() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
    return world;
}

describe('feeds', () => {
    it('reuse their items frame after frame', () => {
        const f = feed('test-a');
        feedPush(f, 'x', 1, 2, 3, 0.2, 1);
        const first = f.items[0];
        f.n = 0;
        feedPush(f, 'y', 4, 5, 6, 0.3, 2);
        expect(f.items[0]).toBe(first);
        expect(f.items[0]).toEqual({ key: 'y', x: 4, y: 5, z: 6, r: 0.3, h: 2 });
        expect(feed('test-a')).toBe(f);
        feeds.delete('test-a');
    });
});

describe('CapsuleSet', () => {
    it('makes, moves and removes capsules with what it is given each tick', () => {
        const world = flatWorld();
        const set = new CapsuleSet<string>(RAPIER);
        set.begin(); set.put(world, 'a', 0, 0, 0, 0.3, 1.7, 0); set.put(world, 'b', 5, 0, 0, 0.2, 1.2, 0); set.end(world);
        world.step();
        expect(set.size).toBe(2);
        expect(world.bodies.len()).toBe(2);
        set.begin(); set.put(world, 'a', 0.05, 0, 0, 0.3, 1.7, 1000 / 60); set.end(world);
        world.step();
        expect(set.size).toBe(1);
        expect(world.bodies.len()).toBe(1);
        // the capsule stands on its feet: its centre is half its height up
        let y = NaN;
        world.forEachRigidBody((b) => { y = b.translation().y; });
        expect(y).toBeCloseTo(0.85);
        set.clear(world);
        expect(world.bodies.len()).toBe(0);
    });

    it('reports only the ones near the player as movers, with their velocity', () => {
        const world = flatWorld();
        const set = new CapsuleSet<number>(RAPIER);
        const off = addMoverSource(set.source);
        for (let i = 0; i <= 30; i++) {
            set.begin();
            set.put(world, 1, i * 0.05, 0, 0, 0.3, 1.7, i * (1000 / 60)); // walking east at 3 m/s
            set.put(world, 2, 50, 0, 0, 0.3, 1.7, i * (1000 / 60));       // far away
            set.end(world);
        }
        const n = gather(0, 0);
        expect(n).toBe(1);
        expect(pool[0].x).toBeCloseTo(1.5);
        expect(pool[0].vx).toBeCloseTo(3, 1);
        expect([pool[0].r, pool[0].h]).toEqual([0.3, 1.7]);
        off();
        set.clear(world);
    });

    it('two puts in the same frame (substeps) are not read as standing still', () => {
        const world = flatWorld();
        const set = new CapsuleSet<number>(RAPIER);
        const off = addMoverSource(set.source);
        for (let i = 0; i <= 30; i++) for (let sub = 0; sub < 2; sub++) {
            set.begin(); set.put(world, 1, i * 0.1, 0, 0, 0.3, 1.7, i * (2000 / 60)); set.end(world);
        }
        gather(0, 0);
        expect(pool[0].vx).toBeCloseTo(3, 1);
        off();
        set.clear(world);
    });
});

/** A calm roe deer as the animal layer feeds it: two capsules along its body (Deer.tsx sizes). */
function deer(world: RAPIER.World, set: CapsuleSet<string>, x: number, z: number) {
    const s = 1.15, r = 0.2 * s, h = 1.3 * s, a = 0.2 * s;
    set.begin();
    set.put(world, 'd', x, 0, z - a, r, h, 0); // facing north (-z)
    set.put(world, 'db', x, 0, z + a, r, h, 0);
    set.end(world);
    return { r, a };
}

describe('bumping into animals and commuters', () => {
    it('the player stops at a deer standing side-on', () => {
        const world = flatWorld();
        const set = new CapsuleSet<string>(RAPIER);
        const off = addMoverSource(set.source);
        const d = deer(world, set, 4, 0);
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0.05);
        let closest = Infinity;
        for (let i = 0; i < 150; i++) {
            world.step();
            p.movers = pool; p.nMovers = gather(p.curr.x, p.curr.z);
            p.step(DT, { x: 3, z: 0, jump: false });
            // distance to the nearer of its two capsules
            const dz = Math.min(Math.abs(p.curr.z + d.a), Math.abs(p.curr.z - d.a));
            closest = Math.min(closest, Math.hypot(p.curr.x - 4, dz));
        }
        expect(closest).toBeGreaterThan(d.r + RADIUS - CROWD.soft - 0.05);
        expect(p.bumped).toBeGreaterThan(0);
        off();
    });

    it('a commuter walking into the player pushes them aside, gently', () => {
        const world = flatWorld();
        const set = new CapsuleSet<string>(RAPIER);
        const off = addMoverSource(set.source);
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        for (let i = 0; i < 20; i++) { world.step(); p.step(DT, { x: 0, z: 0, jump: false }); }
        let maxSpeed = 0;
        for (let i = 0; i < 120; i++) { // walking west through where the player stands, 1.4 m/s
            set.begin(); set.put(world, 'c', 2 - i * 1.4 * DT, 0, 0.1, RADIUS, HEIGHT, i * 1000 * DT); set.end(world);
            world.step();
            p.movers = pool; p.nMovers = gather(p.curr.x, p.curr.z);
            p.step(DT, { x: 0, z: 0, jump: false });
            maxSpeed = Math.max(maxSpeed, Math.hypot(p.vel.x, p.vel.z));
        }
        expect(Math.abs(p.curr.x) + Math.abs(p.curr.z)).toBeGreaterThan(0.3); // moved out of the way
        expect(maxSpeed).toBeLessThan(1.5);                                     // a nudge, not a shove
        off();
    });

    it('a ball kicked at a boar bounces off it', () => {
        const world = flatWorld();
        const set = new CapsuleSet<string>(RAPIER);
        const s = 1.05;
        set.begin(); set.put(world, 'b', 4, 0, -0.25 * s, 0.25 * s, 0.9 * s, 0); set.put(world, 'bb', 4, 0, 0.25 * s, 0.25 * s, 0.9 * s, 0); set.end(world);
        world.step();
        const ball = createProp(RAPIER, world, { id: 4, kind: 'ball', x: 0, z: 0, yaw: 0 }, 0, '+0_+0');
        addProp(ball);
        ball.body.wakeUp();
        ball.kickedAt = 0;
        ball.body.setLinvel({ x: 8, y: 0.5, z: 0 }, true);
        let maxX = 0, minVx = 0;
        for (let i = 0; i < 60; i++) {
            world.step(); afterStep(ball, DT);
            maxX = Math.max(maxX, ball.body.translation().x);
            minVx = Math.min(minVx, ball.body.linvel().x);
        }
        expect(maxX).toBeLessThan(4);
        expect(minVx).toBeLessThan(-1);
        removeProp(ball);
    });
});
