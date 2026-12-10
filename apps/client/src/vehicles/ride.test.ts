import { describe, expect, it } from 'vitest';
import { CAR, newRide, ride, type Ride } from './ride.ts';

/** Drives `s` seconds from (0, 0) northwards: speed, heading and height by time. */
function drive(s: number, v: (t: number) => number, yaw: (t: number) => number = () => 0, y: (t: number) => number = () => 0, fps = 60) {
    const r = newRide(), out: (Ride & { at: number })[] = [];
    let x = 0, z = 0;
    for (let i = 0; i <= s * fps; i++) {
        const t = i / fps;
        ride(r, CAR, t * 1000, x, z, yaw(t), v(t), y(t), 0);
        out.push({ ...r, at: t });
        x -= Math.sin(yaw(t)) * v(t) / fps; z -= Math.cos(yaw(t)) * v(t) / fps;
    }
    return out;
}
const last = <T>(l: T[]) => l[l.length - 1]!;

describe('ride', () => {
    it('wheels roll by the distance driven', () => {
        const r = last(drive(3, () => 10));
        expect(Math.cos(r.spin - 30 / CAR.r)).toBeGreaterThan(0.999);
        expect(r.steer).toBe(0);
    });
    it('the nose dips when it brakes, rocks back and settles', () => {
        const l = drive(6, (t) => (t < 1 ? 10 : Math.max(0, 10 - 4 * (t - 1))));
        expect(l.find((r) => r.at > 2.5)!.pitch).toBeLessThan(-0.02);
        expect(Math.max(...l.filter((r) => r.at > 3.5).map((r) => r.pitch))).toBeGreaterThan(0.003);
        expect(Math.abs(last(l).pitch)).toBeLessThan(0.002);
    });
    it('it squats when it pulls away', () => {
        expect(last(drive(2, (t) => 2 * t)).pitch).toBeGreaterThan(0.01);
    });
    it('leans out of a turn and steers into it', () => {
        const left = last(drive(3, () => 8, (t) => 0.4 * t)), right = last(drive(3, () => 8, (t) => -0.4 * t));
        expect(left.roll).toBeLessThan(-0.02);   // the right side down
        expect(left.steer).toBeGreaterThan(0.1);
        expect(right.roll).toBeCloseTo(-left.roll, 5);
    });
    it('bobs over a bump, not up a hill', () => {
        const bump = drive(4, () => 8, () => 0, (t) => (t > 1 && t < 1.2 ? 0.08 * Math.sin((t - 1) / 0.2 * Math.PI) : 0));
        expect(Math.max(...bump.map((r) => Math.abs(r.up)))).toBeGreaterThan(0.015);
        expect(Math.abs(last(bump).up)).toBeLessThan(0.002);
        const hill = drive(4, () => 8, () => 0, (t) => t * 0.8);
        expect(Math.abs(last(hill).up)).toBeLessThan(0.002);
    });
    it('is much the same at any frame rate, and still after a jump', () => {
        const at = (fps: number) => last(drive(2, (t) => 12 - 3 * t, (t) => 0.2 * t, () => 0, fps));
        expect(at(20).pitch).toBeCloseTo(at(120).pitch, 2);
        expect(at(20).roll).toBeCloseTo(at(120).roll, 2);
        const r = newRide();
        ride(r, CAR, 0, 0, 0, 0, 10, 0, 0);
        ride(r, CAR, 16, 900, 0, 2, 0, 30, 0);
        expect([r.up, r.pitch, r.roll]).toEqual([0, 0, 0]);
    });
});
