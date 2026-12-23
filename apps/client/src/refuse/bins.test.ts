import { expect, it } from 'vitest';
import { REFUSE_EACH, TRUCK } from '@elmhood/protocol';
import { binAt, leftAs, type Stand } from './bins.ts';

const at: Stand = { x: 2.6, y: 100, z: 6, yaw: -1.5 }, truck: Stand = { x: 0, y: 100.1, z: 0, yaw: 0 };

it('a bin goes from the road to the lift, up and over, and back, without a jump', () => {
    expect(binAt(0, at, truck, 1, 0.2)).toMatchObject({ ...at, tip: 0, lid: 'shut' });
    let was = binAt(0, at, truck, 1, 0.2), most = 0, high = 0;
    for (let s = 0; s <= REFUSE_EACH; s += 1 / 60) {
        const b = binAt(s, at, truck, 1, 0.2);
        most = Math.max(most, Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) * 60);
        high = Math.max(high, b.tip);
        // never in the truck, which faces north: its back is at z = TRUCK / 2
        expect(b.z).toBeGreaterThan(TRUCK / 2 + 0.3);
        was = b;
    }
    expect(most).toBeLessThan(6);
    expect(high).toBeGreaterThan(2);
    // and there it is left until it goes home, as those seen later find it
    const left = leftAs(at, 0.2);
    for (const k of ['x', 'y', 'z', 'yaw', 'tip'] as const) expect(was[k]).toBeCloseTo(left[k], 5);
    expect(was.lid).toBe('ajar');
});

it('at the lift it stands right behind the truck, whichever way that faces, its mouth towards it', () => {
    for (const yaw of [0, 1, 2.5, -2]) {
        const b = binAt(1.2, at, { ...truck, yaw }, -1, 0.7), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        expect(-(b.x * fx + b.z * fz)).toBeCloseTo(TRUCK / 2 + 0.42, 5);
        expect(Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz).toBeCloseTo(1, 5);
    }
});
