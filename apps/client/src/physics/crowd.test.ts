// Players bump into each other: the shove maths alone, then a real Rapier world with the local
// player's body and another player's kinematic capsule (as RemoteBodies.tsx makes it), and a
// ball kicked into that capsule.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { crowd, CROWD, type Mover, type CrowdOut } from './crowd.ts';
import { newMotor } from './motor.ts';
import { PlayerBody, HALF, RADIUS, FOOT, HEIGHT } from './playerBody.ts';
import { MOVER_GROUPS } from './groups.ts';
import { trackVelocity } from './track.ts';
import { createProp, addProp, removeProp, afterStep } from './props/registry.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

const person = (x: number, z: number, vx = 0, vz = 0, y = 0): Mover => ({ x, y, z, vx, vz, r: RADIUS, h: HEIGHT });
const out = (): CrowdOut => ({ px: 0, pz: 0, touching: 0 });

describe('crowd (pure)', () => {
    it('ignores people out of reach, above or below', () => {
        const s = newMotor();
        s.vx = 3;
        const o = crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(0.7, 0), person(0.3, 0, 0, 0, 2), person(0.3, 0, 0, 0, -2)], 3, DT, out());
        expect(o.touching).toBe(0);
        expect([o.px, o.pz, s.vx]).toEqual([0, 0, 3]);
    });

    it('a slight overlap pushes out softly, with no momentum', () => {
        const s = newMotor();
        const o = crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(0.55, 0)], 1, DT, out());
        expect(o.touching).toBe(1);
        expect(o.px).toBeLessThan(0);                       // away from them (they are east)
        expect(o.px).toBeGreaterThan(-CROWD.maxPush * DT - 1e-9);
        expect(o.pz).toBeCloseTo(0);
        expect([s.vx, s.vz]).toEqual([0, 0]);
    });

    it('walking into someone deeper than the soft margin loses the speed toward them, keeps the rest', () => {
        const s = newMotor();
        s.vx = 3; s.vz = 1;
        crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(0.4, 0)], 1, DT, out());
        expect(s.vx).toBeCloseTo(0);
        expect(s.vz).toBeCloseTo(1);
    });

    it('following someone who walks away is allowed at their speed', () => {
        const s = newMotor();
        s.vx = 5;
        crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(0.4, 0, 2, 0)], 1, DT, out());
        expect(s.vx).toBeCloseTo(2);
    });

    it('a sprinter shoves you away, capped, and never upward', () => {
        for (const speed of [2, 7, 30]) {
            const s = newMotor();
            crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(-0.5, 0, speed, 0)], 1, DT, out());
            expect(s.vx).toBeGreaterThan(0);
            expect(s.vx).toBeLessThanOrEqual(CROWD.maxKnock);
            expect(s.vx).toBeCloseTo(Math.min(CROWD.maxKnock, speed * CROWD.knock));
            expect(s.vy).toBe(0);
        }
    });

    it('riding a train beside someone is not being shoved by them', () => {
        const s = newMotor(); // velocities relative to the train
        crowd(s, { x: 0, y: 1, z: 0 }, RADIUS, HEIGHT, [person(-0.55, 0, 20, 0, 1)], 1, DT, out(), 20, 0);
        expect([s.vx, s.vz]).toEqual([0, 0]);
        // without the frame, the train's speed would read as a sprint into you
        crowd(s, { x: 0, y: 1, z: 0 }, RADIUS, HEIGHT, [person(-0.55, 0, 20, 0, 1)], 1, DT, out());
        expect(s.vx).toBeCloseTo(CROWD.maxKnock);
    });

    it('someone right on top of you steps you out sideways to their motion', () => {
        const s = newMotor();
        const o = crowd(s, { x: 0, y: 0, z: 0 }, RADIUS, HEIGHT, [person(0, 0, 0, -3)], 1, DT, out());
        expect(Math.abs(o.px)).toBeGreaterThan(0);
        expect(o.pz).toBeCloseTo(0);
    });

    it('tracks velocity from positions, and a teleport is not motion', () => {
        const k = { x: 0, z: 0, vx: 0, vz: 0, t: 0 };
        for (let i = 1; i <= 30; i++) trackVelocity(k, i * 0.05, 0, i * (1000 / 60));
        expect(k.vx).toBeCloseTo(3, 1);
        trackVelocity(k, 500, 0, 31 * (1000 / 60));
        expect([k.vx, k.vz]).toEqual([0, 0]);
    });
});

/** Another player as RemoteBodies.tsx makes them: a kinematic capsule, and a mover entry. */
function otherPlayer(world: RAPIER.World, x: number, z: number) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, FOOT, z));
    world.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(MOVER_GROUPS), body);
    const m = person(x, z);
    const moveTo = (nx: number, nz: number) => {
        m.vx = (nx - m.x) / DT; m.vz = (nz - m.z) / DT; m.x = nx; m.z = nz;
        body.setNextKinematicTranslation({ x: nx, y: FOOT, z: nz });
    };
    return { body, m, moveTo };
}

function flatWorld() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
    return world;
}

describe('players in a real world', () => {
    it('you can not walk or run through a standing player', () => {
        for (const speed of [3, 7]) {
            const world = flatWorld();
            const o = otherPlayer(world, 4, 0);
            const p = new PlayerBody(RAPIER, world);
            p.place(0, 0, 0);
            p.movers = [o.m]; p.nMovers = 1;
            let closest = Infinity;
            for (let i = 0; i < 180; i++) {
                world.step();
                p.step(DT, { x: speed, z: 0, jump: false });
                closest = Math.min(closest, Math.hypot(p.curr.x - 4, p.curr.z));
            }
            expect(closest, `${speed} m/s`).toBeGreaterThan(2 * RADIUS - CROWD.soft - 0.08);
            // (pushing on for seconds you may slide round them, like round a tree: never through)
            expect(p.bumped).toBeGreaterThan(0);
        }
    });

    it('a glancing run slides round them', () => {
        const world = flatWorld();
        const o = otherPlayer(world, 4, 0.25);
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        p.movers = [o.m]; p.nMovers = 1;
        for (let i = 0; i < 180; i++) { world.step(); p.step(DT, { x: 5, z: 0, jump: false }); }
        expect(p.curr.x).toBeGreaterThan(6);       // got past
        expect(p.curr.z).toBeLessThan(-0.2);       // round their side
    });

    it('a player running into you shoves you along, a few m/s, feet on the ground', () => {
        const world = flatWorld();
        const o = otherPlayer(world, -3, 0);
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        p.movers = [o.m]; p.nMovers = 1;
        for (let i = 0; i < 20; i++) { world.step(); p.step(DT, { x: 0, z: 0, jump: false }); }
        let maxSpeed = 0, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < 90; i++) { // they sprint east through where you stand
            o.moveTo(o.m.x + 7 * DT, 0);
            world.step();
            p.step(DT, { x: 0, z: 0, jump: false });
            maxSpeed = Math.max(maxSpeed, Math.hypot(p.vel.x, p.vel.z));
            minY = Math.min(minY, p.curr.y); maxY = Math.max(maxY, p.curr.y);
        }
        expect(p.curr.x).toBeGreaterThan(0.5);          // pushed along
        expect(maxSpeed).toBeLessThan(CROWD.maxKnock + 0.5); // shoved, not launched
        expect(maxY - minY).toBeLessThan(0.05);         // never off the ground
        expect(p.motor.grounded).toBe(true);
    });

    it('a ball kicked into another player bounces off them', () => {
        const world = flatWorld();
        otherPlayer(world, 5, 0);
        world.step();
        const ball = createProp(RAPIER, world, { id: 3, kind: 'ball', x: 0, z: 0, yaw: 0 }, 0, '+0_+0');
        addProp(ball);
        ball.body.wakeUp();
        ball.kickedAt = 0;
        ball.body.setLinvel({ x: 10, y: 1, z: 0 }, true);
        let maxX = 0, minVx = 0;
        for (let i = 0; i < 60; i++) {
            world.step(); afterStep(ball, DT);
            maxX = Math.max(maxX, ball.body.translation().x);
            minVx = Math.min(minVx, ball.body.linvel().x);
        }
        expect(maxX).toBeLessThan(5 - RADIUS);
        expect(minVx).toBeLessThan(-1);
        removeProp(ball);
    });

    it("another player's capsule doesn't block the character controller", () => {
        // without crowd (no movers given), the controller walks straight through: crowd alone
        // decides how people meet, so a shove is soft and never a wall
        const world = flatWorld();
        otherPlayer(world, 3, 0);
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        for (let i = 0; i < 120; i++) { world.step(); p.step(DT, { x: 3, z: 0, jump: false }); }
        expect(p.curr.x).toBeGreaterThan(4);
    });
});
