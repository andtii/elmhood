// Driving a monster truck in a real Rapier world: it goes over grass as fast as the street allows, climbs
// a wrecked car, flies off a jump and lands beyond it, and still stops for somebody in its way.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import type { Who } from '../taxi/ahead.ts';
import { Car, type Round } from '../taxi/car.ts';
import { JUMPS, moundCorners, ringStops, tyres } from './track.ts';
import { inFrame, onTrack, TRACK } from './depot.ts';
import { ROUGH, TRUCK } from './truck.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

/** Flat at y = 0, driving north (-z) from z = 0; a jump up to `high` from z = -a to z = -b, and boxes [z, height]. */
function field(jump: [number, number, number] | null, boxes: [number, number][] = [], mound: number[] | null = null) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));
    if (jump) {
        const [a, b, h] = jump, w = 3;
        world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array([-w, -0.3, -a, w, -0.3, -a, -w, -0.3, -b, w, -0.3, -b, -w, h, -b, w, h, -b]))!);
    }
    if (mound) world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(mound))!);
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
    it('comes up one of the track\'s jumps from its side and down the other', () => {
        for (const j of JUMPS) for (const u of [0.35, 0.6, 0.85]) {
            // (the jump lies across the way, so many of its lengths up it)
            const at = j.a + (u - 0.5) * j.len * j.way, { car, go, top } = field(null, [], moundCorners(j).flatMap(([a, b, y]) => [a - at, y, -25 + (b - j.b)]));
            go(7);
            expect(car.z).toBeLessThan(-40);
            expect(top()).toBeGreaterThan(u * j.high * 0.7);
            expect(car.y).toBeCloseTo(0, 1);
        }
    });
    it('hops over what its wheels climb in one step, and is never thrown up in the air by it', () => {
        for (const high of [0.3, 0.62, 0.78]) for (const ahead of [0.4, 1]) {
            const { car, go, top } = field(null, [[-25, high], [-29, high], [-33.5, high]]);
            go(14, ahead);
            expect(car.z).toBeLessThan(-40);
            expect(top()).toBeLessThan(high + 0.8);
            expect(car.air).toBe(0);
        }
    });
    it('is held in by the ring of tyres, but for the ways out at its ends, and can always back away', () => {
        const half = TRUCK.halfLen, heading = (a: number, b: number) => { const o = onTrack(0, 0), p = onTrack(a, b); return [p.x - o.x, p.z - o.z] as const; };
        const stops = (a: number, b: number, da: number, db: number) => { const p = onTrack(a, b), [dx, dz] = heading(da, db); return ringStops(p.x + dx * half, p.z + dz * half, dx, dz, half); };
        for (const t of tyres()) { const f = inFrame(t.x, t.z), side = Math.abs(f.b) > TRACK.wide - 0.1; expect(side ? stops(f.a, Math.sign(f.b) * (TRACK.wide - half), 0, Math.sign(f.b)) : stops(Math.sign(f.a) * (TRACK.half - half), f.b, Math.sign(f.a), 0)).toBe(true); }
        expect(stops(TRACK.half - half, 0, 1, 0)).toBe(false);
        expect(stops(-TRACK.half + half, 1, -1, 0)).toBe(false);
        expect(stops(0, TRACK.wide - half, 0, -1)).toBe(false);
        // (already half over it: back, not on)
        expect(stops(0, TRACK.wide - 1, 0, 1)).toBe(true); expect(stops(0, TRACK.wide - 1, 0, -1)).toBe(false);
        expect(stops(60, 60, 1, 0)).toBe(false);
    });
    it('lets one out on the ground and not in a jump, but again when it falls and finds no ground', () => {
        const { car, go } = field(null);
        expect(car.letsOut).toBe(true);
        go(2);
        expect(car.letsOut).toBe(false);
        car.air = 1;
        expect(car.letsOut).toBe(false);
        car.put(5000, 0, 5000, 0);
        go(2);
        expect(car.air).toBeGreaterThan(0); expect(car.letsOut).toBe(false);
        go(4);
        expect(car.letsOut).toBe(true);
    });
    it('still stops for somebody in its way', () => {
        const { car, who, go } = field(null);
        who.push({ x: 0, y: 0, z: -40, vx: 0, vz: 0, r: 0.3, h: 1.7 });
        go(10);
        expect(car.z).toBeGreaterThan(-40 + TRUCK.halfLen + 0.3);
        expect(Math.abs(car.ride.v)).toBeLessThan(0.3);
    });
});
