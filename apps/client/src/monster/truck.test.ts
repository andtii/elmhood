// Driving a monster truck in a real Rapier world: it goes over grass as fast as the street allows, climbs
// a wrecked car, flies off a jump and lands beyond it, and still stops for somebody in its way.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import type { Who } from '../taxi/ahead.ts';
import { TOWN } from '../taxi/ahead.ts';
import { Car, type Round } from '../taxi/car.ts';
import { ROUGH, TRUCK } from './truck.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

/** Flat at y = 0, driving north (-z) from z = 0; a jump up to `high` from z = -a to z = -b, and boxes [z, height]. */
function field(jump: [number, number, number] | null, boxes: [number, number][] = []) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));
    if (jump) {
        const [a, b, h] = jump, w = 3;
        world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array([-w, -0.3, -a, w, -0.3, -a, -w, -0.3, -b, w, -0.3, -b, -w, h, -b, w, h, -b]))!);
    }
    for (const [z, h] of boxes) world.createCollider(RAPIER.ColliderDesc.cuboid(3, h / 2, 0.9).setTranslation(0, h / 2, z));
    world.step();
    sim.world = world;
    const b = new PlayerBody(RAPIER, world), car = new Car(RAPIER, 0, 0, 0, 0, TRUCK);
    // (off the streets: what a field allows a taxi, 7 km/h)
    const who: Who[] = [];
    const round: Round = { who, n: 0, zebras: [], closed: null, limit: 7 / 3.6, pace: 1, edge: () => false, street: false };
    let top = 0, flew = 0, landed = 0;
    const go = (s: number, ahead = 1) => {
        for (let i = 0; i < s * 60; i++) {
            world.step();
            round.n = who.length;
            car.tick(b, { ahead, aim: 0, brake: false }, round, DT);
            top = Math.max(top, car.y);
            if (car.air) flew += DT;
            if (car.landed) { landed = Math.max(landed, car.landed); car.landed = 0; }
        }
    };
    return { car, round, who, go, top: () => top, flew: () => flew, landed: () => landed };
}

describe('the monster truck', () => {
    it('goes over a field as fast as it may there, and on a street as fast as that allows', () => {
        const { car, round, go } = field(null);
        go(8);
        expect(car.ride.v).toBeGreaterThan(ROUGH * 0.95);
        expect(car.ride.v).toBeLessThanOrEqual(ROUGH + 0.01);
        round.street = true; round.limit = 60 / 3.6;
        go(8);
        expect(car.ride.v).toBeCloseTo(60 / 3.6, 1);
    });
    it('climbs a crushed car, which a taxi would stop at', () => {
        const { car, go } = field(null, [[-25, 0.65]]);
        go(6);
        expect(car.z).toBeLessThan(-40);
        expect(car.y).toBeCloseTo(0, 1);
    });
    it('flies off a jump going fast, and lands beyond it', () => {
        const { car, go, top, flew, landed } = field([30, 37, 1.5]);
        go(9);
        expect(flew()).toBeGreaterThan(0.4);
        expect(top()).toBeGreaterThan(1.2);
        expect(landed()).toBeGreaterThan(2);
        expect(car.z).toBeLessThan(-60);
        expect(car.air).toBe(0);
        expect(car.y).toBeCloseTo(0, 1);
    });
    it('rolls up a jump slowly and drops off its back, softly', () => {
        const { car, go, top, flew, landed } = field([12, 19, 1.5]);
        go(10, 0.25);
        expect(car.z).toBeLessThan(-24);
        expect(top()).toBeGreaterThan(1);
        expect(flew()).toBeLessThan(1);
        expect(landed()).toBeLessThan(6);
        expect(car.y).toBeCloseTo(0, 1);
    });
    it('still stops for somebody in its way', () => {
        const { car, who, go } = field(null);
        who.push({ x: 0, y: 0, z: -40, vx: 0, vz: 0, r: 0.3, h: 1.7 });
        go(10);
        expect(car.z).toBeGreaterThan(-40 + TRUCK.halfLen + 0.3);
        expect(Math.abs(car.ride.v)).toBeLessThan(0.3);
    });
});
