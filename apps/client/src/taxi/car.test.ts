// Driving the taxi in a real Rapier world: it goes, turns, takes a kerb, stops at a wall, and above all
// for people: one standing there, a child stepping out, a zebra, a closed level crossing.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { DRIVE_HALF_LEN, DRIVE_HALF_WID } from '@elmhood/protocol';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { TOP, TOWN, stopping, type Who } from './ahead.ts';
import { Car, type Round } from './car.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

const person = (x: number, z: number, vx = 0, vz = 0, r = 0.3): Who => ({ x, y: 0, z, vx, vz, r, h: 1.7 });
/** Flat at y = 0, and boxes [z from, z to, height] across the way; it drives north (-z) from z = 0. */
function town(boxes: [number, number, number][] = []) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));
    for (const [a, b, h] of boxes) world.createCollider(RAPIER.ColliderDesc.cuboid(20, h / 2, (a - b) / 2).setTranslation(0, h / 2, (a + b) / 2));
    world.step();
    sim.world = world;
    const b = new PlayerBody(RAPIER, world), car = new Car(RAPIER, 0, 0, 0, 0);
    const round: Round = { who: [], n: 0, zebras: [], closed: null, limit: TOWN, pace: 1, edge: () => false };
    const who: Who[] = [];
    round.who = who;
    /** the least room there has been between the car as it moved and somebody (m; under 0: it hit them) */
    let least = Infinity;
    const go = (s: number, ahead = 1, aim = 0, brake = false, each?: (t: number) => void) => {
        for (let i = 0; i < s * 60; i++) {
            world.step();
            round.n = who.length;
            for (const w of who) { w.x += w.vx * DT; w.z += w.vz * DT; }
            car.tick(b, { ahead, aim, brake }, round, DT);
            each?.(i * DT);
            if (Math.abs(car.ride.v) < 0.3) continue;   // (who walks into a standing car isn't hit)
            const sn = Math.sin(car.ride.yaw), cs = Math.cos(car.ride.yaw);
            for (const w of who) {
                const dx = w.x - car.x, dz = w.z - car.z, along = Math.abs(dx * sn + dz * cs) - DRIVE_HALF_LEN, side = Math.abs(dx * cs - dz * sn) - DRIVE_HALF_WID;
                least = Math.min(least, along < 0 && side < 0 ? 0 : Math.hypot(Math.max(0, along), Math.max(0, side)) - w.r);
            }
        }
    };
    return { b, car, round, who, go, least: () => least };
}

describe('the taxi', () => {
    it('drives off, never over the limit, the player in its middle', () => {
        const { b, car, go } = town();
        go(12);
        expect(car.ride.v).toBeGreaterThan(TOWN * 0.95);
        expect(car.ride.v).toBeLessThanOrEqual(TOWN + 0.01);
        expect(Math.hypot(b.curr.x - car.x, b.curr.z - car.z)).toBeLessThan(0.01);
        expect(car.y).toBeCloseTo(0, 1);
    });
    it('keeps a slower street, and comes down to it softly', () => {
        const { car, round, go } = town();
        go(12);
        round.limit = 30 / 3.6;
        const was = car.ride.v;
        go(0.5);
        expect(was - car.ride.v).toBeLessThan(2);
        go(6);
        expect(car.ride.v).toBeCloseTo(30 / 3.6, 1);
    });
    it('turns, but not on the spot, and backs', () => {
        const { car, go } = town();
        go(1, 0, 1);
        expect(car.ride.yaw).toBeCloseTo(0, 3);
        go(4, 0.5, Math.PI / 2);
        expect(car.x).toBeLessThan(-4);
        expect(car.ride.yaw).toBeGreaterThan(1);
        go(2, 0, car.ride.yaw, true);
        const x = car.x;
        go(3, -1, car.ride.yaw);
        expect(car.x).toBeGreaterThan(x + 2);
    });
    it('takes a kerb, not a wall, and gets away from it again', () => {
        const kerb = town([[-10, -60, 0.15]]);
        kerb.go(6);
        expect(kerb.car.z).toBeLessThan(-20);
        expect(kerb.car.y).toBeGreaterThan(0.12);
        const wall = town([[-30, -31, 3]]);
        wall.go(12);
        expect(wall.car.z - DRIVE_HALF_LEN).toBeGreaterThan(-30);
        expect(wall.car.ride.v).toBeLessThan(0.1);
        expect(wall.car.stuck).toBeGreaterThan(1);
        const z = wall.car.z;
        wall.go(3, -1);
        expect(wall.car.z).toBeGreaterThan(z + 2);
    });
    it('gets away even when it stands into something', () => {
        const { car, go } = town([[-2.2, -3, 3]]);
        go(1);
        go(3, -1);
        expect(car.z).toBeGreaterThan(2);
        go(4);
        expect(car.z - DRIVE_HALF_LEN).toBeGreaterThan(-2.3);
    });
    it('pulls out of a row by itself, to the left and on, and not when somebody is there', () => {
        const { car, go, round, who, b } = town();
        expect(car.pullOut(2.6, round, b)).toBe(true);
        go(1.8, 0);
        expect(car.x).toBeCloseTo(-2.6, 1);
        expect(car.z).toBeCloseTo(-5, 0);
        expect(Math.abs(car.ride.yaw)).toBeLessThan(0.05);
        const other = town();
        other.who.push(person(-2.5, -4));
        other.round.n = 1;
        expect(other.car.pullOut(2.6, other.round, other.b)).toBe(false);
        expect(who.length).toBe(0);
    });
    it('climbs no stairs or low walls', () => {
        const { car, go } = town([[-20, -40, 0.4]]);
        go(10);
        expect(car.z - DRIVE_HALF_LEN).toBeGreaterThan(-20.1);
        expect(car.y).toBeLessThan(0.1);
    });
});

describe('nobody is hit', () => {
    it('stops for somebody who stands in the street, however long the gas is held', () => {
        for (const x of [-1.2, 0, 0.9]) for (const z of [-20, -35, -70]) {
            const t = town();
            t.who.push(person(x, z));
            t.go(20);
            expect(t.least(), `at ${x}, ${z}`).toBeGreaterThan(1.5);
            expect(t.car.ride.v).toBeLessThan(0.05);
            expect(t.car.held).toBe('who');
        }
    });
    it('drives on when they have gone, and past those on the pavement', () => {
        const t = town();
        t.who.push(person(0, -20), person(3, -30), person(-3, -40));
        t.go(8);
        t.who[0]!.x = 30;
        t.go(12);
        expect(t.car.z).toBeLessThan(-60);
        expect(t.least()).toBeGreaterThan(1);
    });
    it('stops for whoever stands in the road, a wall and a closed crossing at 80 and at 100', () => {
        for (const kmh of [80, 100]) {
            const t = town();
            t.round.limit = kmh / 3.6;
            t.who.push(person(0.5, -230));
            let top = 0;
            t.go(30, 1, 0, false, () => { top = Math.max(top, t.car.ride.v); });
            expect(top * 3.6, `${kmh}`).toBeGreaterThan(kmh * 0.95);
            expect(t.least(), `${kmh}`).toBeGreaterThan(1);
            const wall = town([[-230, -240, 3]]);
            wall.round.limit = kmh / 3.6;
            wall.go(30);
            expect(wall.car.z - DRIVE_HALF_LEN, `${kmh}`).toBeGreaterThan(-230);
            const train = town();
            train.round.limit = kmh / 3.6;
            train.round.closed = { x: 0, z: -230, line: 5, dir: [0, 1], half: 4 };
            train.go(30);
            expect(train.car.z - DRIVE_HALF_LEN, `${kmh}`).toBeGreaterThan(-225.5);
        }
    });
    it('stops for a child who runs out as it comes at 80 or 100, from as far off as it can stop', () => {
        for (const v of [80 / 3.6, TOP]) for (const speed of [1.4, 3, 5]) for (const more of [6, 12, 20]) {
            let off = 0;
            while (stopping(off) < v) off++;
            const t = town(), child = person(-5, -230, 0, 0, 0.25);
            t.round.limit = v;
            t.who.push(child);
            t.go(25, 1, 0, false, () => { if (!child.vx && t.car.z - DRIVE_HALF_LEN - child.z < off + more) child.vx = speed; if (child.x > 5) child.vx = 0; });
            expect(t.least(), `${(v * 3.6).toFixed(0)} km/h, ${speed} m/s, ${more} m`).toBeGreaterThan(0.2);
        }
    });
    it('stops for a child who runs out from the side as it comes at 50', () => {
        // the child sets off at 3 m/s from 3 m beside the lane, when the car is so far off that it can stop
        for (const speed of [1.4, 3, 5]) for (const off of [22, 26, 32]) {
            const t = town();
            const child = person(-5, -120, 0, 0, 0.25);
            t.who.push(child);
            t.go(18, 1, 0, false, () => { if (!child.vx && t.car.z - DRIVE_HALF_LEN - child.z < off) child.vx = speed; if (child.x > 5) child.vx = 0; });
            expect(t.least(), `${speed} m/s, ${off} m`).toBeGreaterThan(0.2);
        }
    });
    it('stops for somebody it would back into, and in a bend', () => {
        const back = town();
        back.who.push(person(0.3, 9));
        back.go(8, -1);
        expect(back.least()).toBeGreaterThan(1.5);
        const bend = town();
        // somebody stands on the arc it goes round
        bend.go(3);
        const { x, z } = bend.car;
        bend.who.push(person(x - 9, z - 11));
        bend.go(8, 1, Math.PI / 2);
        expect(bend.least()).toBeGreaterThan(0.2);
    });
    it('somebody who comes right in front of it stops it as fast as it can', () => {
        const t = town();
        t.go(10);
        const v = t.car.ride.v, z = t.car.z;
        t.who.push(person(0, z - DRIVE_HALF_LEN - 6));
        t.go(0.5);
        expect(v - t.car.ride.v).toBeGreaterThan(3.4);
    });
    it('stops short of a zebra with somebody at it, and goes on when they have crossed', () => {
        const t = town();
        t.round.zebras = [{ x: 0, z: -60 }];
        const w = person(-4, -60);
        t.who.push(w);
        t.go(9);
        expect(t.car.z - DRIVE_HALF_LEN).toBeGreaterThan(-58);
        expect(t.car.ride.v).toBeLessThan(0.1);
        w.vx = 1.4;
        t.go(6);
        expect(t.least()).toBeGreaterThan(1.5);
        t.go(6);
        expect(t.car.z).toBeLessThan(-70);
    });
    it('drives on past people who walk by a zebra along the pavement', () => {
        const t = town();
        t.round.zebras = [{ x: 0, z: -40 }];
        for (let i = 0; i < 40; i++) t.who.push(person(4.2, -80 + i * 3, 0, -1.4));
        t.go(14);
        expect(t.car.z).toBeLessThan(-60);
        expect(t.least()).toBeGreaterThan(1);
    });
    it('is not held for ever by somebody who only stands at a zebra', () => {
        const t = town();
        t.round.zebras = [{ x: 0, z: -40 }];
        t.who.push(person(-4, -40));
        t.go(25);
        expect(t.car.z).toBeLessThan(-60);
        expect(t.least()).toBeGreaterThan(1.5);
    });
    it('waits at a closed level crossing, and drives off one that closes over it', () => {
        const t = town(), closed = { x: 0, z: -70, line: 6, dir: [0, 1], half: 3.5 };
        t.round.closed = closed;
        t.go(14);
        expect(t.car.z - DRIVE_HALF_LEN).toBeGreaterThan(-64);
        expect(t.car.z - DRIVE_HALF_LEN).toBeLessThan(-60);
        expect(t.car.held).toBe('train');
        t.round.closed = null;
        t.go(2.2);
        t.round.closed = closed;
        t.go(8);
        expect(t.car.z).toBeLessThan(-80);
    });
});
