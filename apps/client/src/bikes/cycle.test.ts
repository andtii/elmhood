// Riding the player's body in a real Rapier world: kerbs, walls, slopes and stairs.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { cycleTick } from './cycle.ts';
import { stance } from './pose.ts';
import type { Ride } from './ride.ts';
import { underOnPath } from './wheelGround.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

/** Flat at y = 0, and boxes [z from, z to, height] across the way; rides north (-z) from z = 0. */
function town(boxes: [number, number, number][] = [], tilt = 0) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), box = (d: RAPIER.ColliderDesc) => world.createCollider(d);
    box(RAPIER.ColliderDesc.cuboid(100, 1, 100).setTranslation(0, -1, 0));
    for (const [a, b, h] of boxes) box(RAPIER.ColliderDesc.cuboid(10, h / 2, (a - b) / 2).setTranslation(0, h / 2, (a + b) / 2));
    if (tilt) box(RAPIER.ColliderDesc.cuboid(10, 0.5, 30).setTranslation(0, Math.sin(tilt) * 30 - Math.cos(tilt) * 0.5, -10 - Math.cos(tilt) * 30 - Math.sin(tilt) * 0.5).setRotation({ x: Math.sin(tilt / 2), y: 0, z: 0, w: Math.cos(tilt / 2) }));
    world.step();
    sim.world = world;
    const b = new PlayerBody(RAPIER, world);
    b.place(0, 0, 0);
    b.cycling(true);
    const r: Ride = { v: 0, yaw: 0, rate: 0, stuck: 0 }, fit = { y: 0, pitch: 0 };
    const go = (s: number, ahead = 1, aim = 0, each?: () => void) => {
        for (let i = 0; i < s * 60; i++) {
            world.step();
            stance(underOnPath, b.curr.x, b.curr.y, b.curr.z, r.yaw, fit);
            cycleTick(r, b, { ahead, aim, fast: false, brake: false }, fit.pitch, DT);
            each?.();
        }
    };
    return { b, r, go };
}

describe('on a bicycle', () => {
    it('rides off on the flat, and turns', () => {
        const { b, r, go } = town();
        go(4);
        expect(r.v).toBeGreaterThan(7.5);
        expect(b.curr.z).toBeLessThan(-20);
        go(2, 1, Math.PI / 2);
        expect(b.curr.x).toBeLessThan(-5);
    });
    it('takes a kerb', () => {
        const { b, r, go } = town([[-10, -60, 0.18]]);
        go(4);
        expect(b.curr.z).toBeLessThan(-18);
        expect(b.curr.y).toBeGreaterThan(0.15);
        expect(r.v).toBeGreaterThan(6);
    });
    it('stops at a wall, its front wheel short of it, and can be pushed back', () => {
        const { b, r, go } = town([[-12, -13, 3]]);
        let nearest = 99;
        go(5, 1, 0, () => { nearest = Math.min(nearest, b.curr.z + 12); });
        expect(nearest).toBeGreaterThan(0.7);
        expect(r.v).toBeLessThan(0.1);
        go(1.5, -1);
        expect(b.curr.z + 12).toBeGreaterThan(nearest + 0.7);
    });
    it('climbs no stairs', () => {
        const { b, go } = town(Array.from({ length: 10 }, (_, i) => [-8 - i * 0.3, -20, 0.17 * (i + 1)] as [number, number, number]));
        go(8);
        expect(b.curr.y).toBeLessThan(0.4);
        expect(b.curr.z).toBeGreaterThan(-9);
    });
    it('climbs a hill, more slowly; not a steep bank', () => {
        const hill = town([], 0.14);
        hill.go(7);
        expect(hill.b.curr.y).toBeGreaterThan(1.5);
        expect(hill.r.v).toBeLessThan(9);
        // as steep as Paradisbacken gets: still up it, at a pace that is fun
        const steep = town([], 0.3);
        steep.go(8);
        expect(steep.b.curr.y).toBeGreaterThan(8);
        expect(steep.r.v).toBeGreaterThan(6);
        const bank = town([], 0.6);
        bank.go(7);
        expect(bank.b.curr.y).toBeLessThan(0.8);
    });
});
