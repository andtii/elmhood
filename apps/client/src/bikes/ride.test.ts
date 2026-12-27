import { describe, expect, it } from 'vitest';
import { RIDE, blocked, boundAim, leanOf, stepRide, type Ride, type RideInput } from './ride.ts';

const DT = 1 / 60;
const flat: RideInput = { ahead: 0, aim: 0, fast: false, brake: false, slope: 0, block: 99 };
function go(r: Ride, seconds: number, i: Partial<RideInput>) {
    let d = 0;
    for (let t = 0; t < seconds; t += DT) { stepRide(r, { ...flat, aim: r.yaw, ...i }, DT); d += r.v * DT; }
    return d;
}
const still = (): Ride => ({ v: 0, yaw: 0, rate: 0, stuck: 0 });

describe('riding', () => {
    it('is faster than running, after a few seconds, and faster still at a sprint', () => {
        const r = still();
        go(r, 4, { ahead: 1 });
        expect(r.v).toBeCloseTo(RIDE.cruise);
        expect(r.v).toBeGreaterThan(7);
        go(r, 3, { ahead: 1, fast: true });
        expect(r.v).toBeCloseTo(RIDE.sprint);
    });
    it('rolls on when you stop pedalling, stops in metres when you brake, and never brakes into backwards', () => {
        const r = still();
        go(r, 4, { ahead: 1 });
        expect(go(r, 2, {})).toBeGreaterThan(10);
        expect(go(r, 0.9, { ahead: -1 })).toBeLessThan(5);
        const b = { ...still(), v: 8 };
        go(b, 3, { brake: true });
        expect(b.v).toBe(0);
        go(b, 2, { ahead: -1 });
        expect(b.v).toBeCloseTo(-RIDE.back);
    });
    it('turns wide at speed and tight at a crawl', () => {
        const turned = (v: number) => { const r = { v, yaw: 0, rate: 0, stuck: 0 }; go(r, 0.5, { ahead: v / RIDE.cruise, aim: 1.2 }); return r.yaw; };
        expect(turned(1.5)).toBeGreaterThan(turned(8) * 1.5);
        const r = { v: 8, yaw: 0, rate: 0, stuck: 0 };
        for (let t = 0; t < 6; t += DT) { stepRide(r, { ...flat, ahead: 1, aim: 1 }, DT); expect(Math.abs(r.v * r.rate)).toBeLessThan(RIDE.grip + 0.3); }
        expect(r.yaw).toBeCloseTo(1, 1);
    });
    it('follows the shorter way round, and the aim stays within reach', () => {
        const r = { v: 2, yaw: 3, rate: 0, stuck: 0 };
        stepRide(r, { ...flat, aim: -3 }, DT);
        expect(r.rate).toBeGreaterThan(0);
        expect(boundAim(3, 0)).toBeCloseTo(RIDE.ahead);
        expect(boundAim(-0.2, 0)).toBeCloseTo(-0.2);
    });
    it('leans into the turn, not over', () => {
        expect(leanOf(8, 0.6)).toBeGreaterThan(0.3);
        expect(leanOf(8, -0.6)).toBeLessThan(-0.3);
        expect(leanOf(11, 2)).toBe(RIDE.lean);
        expect(leanOf(0, 2)).toBe(0);
    });
    it('stops at what is in the way', () => {
        const r = { v: 8, yaw: 0, rate: 0, stuck: 0 };
        go(r, 0.4, { ahead: 1, block: 0 });
        expect(r.v).toBe(0);
        const w = { v: 8, yaw: 0, rate: 0, stuck: 0 };
        for (let t = 0; t < 0.4; t += DT) blocked(w, 0, DT);
        expect(w.v).toBe(0);
    });
    it('is slower uphill', () => {
        const up = still(), down = still();
        go(up, 6, { ahead: 1, slope: 0.15 }); go(down, 6, { ahead: 1, slope: -0.1 });
        expect(up.v).toBeLessThan(RIDE.cruise * 0.9);
        expect(up.v).toBeGreaterThan(RIDE.cruise * 0.75);
        expect(down.v).toBeGreaterThan(RIDE.cruise);
    });
    it('gets going at once, and rolls down a hill by itself, faster than one pedals on the flat but not for ever faster', () => {
        const r = still();
        go(r, 1, { ahead: 1 });
        expect(r.v).toBeGreaterThan(5);
        const d = { ...still(), v: 2 };
        go(d, 12, { slope: -0.25 });
        expect(d.v).toBeGreaterThan(RIDE.cruise);
        expect(d.v).toBeLessThan(RIDE.sprint * (1 + RIDE.down));
        const s = still();
        go(s, 3, { slope: -0.25 });
        expect(s.v).toBe(0);                                             // standing still it stays
    });
    it('holds a tighter turn in a banked bend', () => {
        const flatBend = { ...still(), v: 9 }, banked = { ...still(), v: 9 };
        go(flatBend, 0.5, { ahead: 1, aim: 2.5 }); go(banked, 0.5, { ahead: 1, aim: 2.5, hold: 2.2 });
        expect(banked.yaw).toBeGreaterThan(flatBend.yaw * 1.4);
    });
});
