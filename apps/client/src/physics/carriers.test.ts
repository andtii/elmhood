// Carrier maths: points ride along with a moving, turning body.
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { carryPoint, velocityAt, yawDelta, newCarrier, moveCarrier, pushOut, type Carrier } from './carriers.ts';

const pose = (x: number, z: number, yaw: number) => new Matrix4().makeRotationY(yaw).setPosition(x, 100, z);

describe('carriers', () => {
    it('carries a point by the body translation', () => {
        const c = newCarrier(pose(0, 0, 0));
        moveCarrier(c, pose(0.5, -0.2, 0), 0.1, false);
        const p = carryPoint(c, new Vector3(3, 104, 1), new Vector3());
        expect(p.x).toBeCloseTo(3.5); expect(p.y).toBeCloseTo(104); expect(p.z).toBeCloseTo(0.8);
        const v = velocityAt(c, new Vector3(3, 104, 1), new Vector3());
        expect(v.x).toBeCloseTo(5); expect(v.z).toBeCloseTo(-2);
    });

    it('velocity uses the sim time the motion covered, not the physics step', () => {
        const c = newCarrier(pose(0, 0, 0));
        moveCarrier(c, pose(0.5, 0, 0), 0.025, false); // the clock caught up: 25 ms in one tick
        expect(velocityAt(c, new Vector3(), new Vector3()).x).toBeCloseTo(20);
    });

    it('turning carriers move off-centre points faster', () => {
        const c = newCarrier(pose(0, 0, 0));
        moveCarrier(c, pose(0, 0, 0.1), 1, false);
        expect(velocityAt(c, new Vector3(10, 100, 0), new Vector3()).length()).toBeCloseTo(10 * 2 * Math.sin(0.05), 3);
    });

    it('carries a point round a curve (the body turns)', () => {
        const c: Carrier = { prev: pose(10, 0, 0), curr: pose(10, 0, Math.PI / 2), teleported: false };
        // a point 2 m along +x from the centre ends up 2 m along -z (rotation.y sense)
        const p = carryPoint(c, new Vector3(12, 100, 0), new Vector3());
        expect(p.x).toBeCloseTo(10); expect(p.z).toBeCloseTo(-2);
        expect(yawDelta(c)).toBeCloseTo(Math.PI / 2);
        const back: Carrier = { prev: pose(0, 0, 3.1), curr: pose(0, 0, -3.1), teleported: false };
        expect(yawDelta(back)).toBeCloseTo(2 * Math.PI - 6.2); // wraps the short way
    });

    it('keeps the last ordinary velocity through a clock snap', () => {
        const c = newCarrier(pose(0, 0, 0));
        expect(velocityAt(c, new Vector3(), new Vector3()).length()).toBe(0);      // brand new
        moveCarrier(c, pose(1, 0, 0), 0.1, false);
        expect(velocityAt(c, new Vector3(), new Vector3()).x).toBeCloseTo(10);
        moveCarrier(c, pose(40, 0, 0), 0.5, true);                                 // the clock jumped
        expect(carryPoint(c, new Vector3(1, 0, 0), new Vector3()).x).toBeCloseTo(40); // still carried
        expect(velocityAt(c, new Vector3(), new Vector3()).x).toBeCloseTo(10);        // not 78 m/s
    });

    it('a teleport carries nothing and has no velocity', () => {
        const c: Carrier = { prev: pose(0, 0, 0), curr: pose(500, 0, 1), teleported: true };
        const p = carryPoint(c, new Vector3(1, 2, 3), new Vector3());
        expect(p.toArray()).toEqual([1, 2, 3]);
        expect(velocityAt(c, p, new Vector3()).length()).toBe(0);
        expect(yawDelta(c)).toBe(0);
    });

    describe('pushOut', () => {
        // a 20 m car along local x, 3 m wide, 4 m tall, standing on rails at y = 100, turned 90°
        const car = () => newCarrier(pose(0, 0, Math.PI / 2), { cx: 0, cy: 2, cz: 0, hx: 10, hy: 2, hz: 1.5 });
        const R = 0.3, H = 0.55, FOOT = R + H;
        const o = new Vector3();

        it('leaves a capsule that does not overlap alone', () => {
            expect(pushOut(car(), new Vector3(5, 100 + FOOT, 0), R, H, o)).toBe(0);
            expect(o.length()).toBe(0);
            expect(pushOut(car(), new Vector3(0, 104.5 + FOOT, 0), R, H, o)).toBe(0); // above the roof
        });

        it('sends a capsule on the track out of the nearer side, never down', () => {
            // local frame is turned 90° about y: local z = world x, local x = world -z
            const side = pushOut(car(), new Vector3(0.4, 100.3 + FOOT, 2), R, H, o);
            expect(Math.abs(side)).toBe(1);
            expect(o.y).toBe(0);
            expect(0.4 + o.x).toBeCloseTo(1.81, 2);  // clear of the side by the radius
            expect(o.z).toBeCloseTo(0, 6);           // not along the train
        });

        it('lifts a capsule whose feet are just under the roof onto it', () => {
            const side = pushOut(car(), new Vector3(0, 103.7 + FOOT, 0), R, H, o);
            expect(side).toBe(2);
            expect(o.y).toBeCloseTo(0.31, 2);
        });
    });
});
