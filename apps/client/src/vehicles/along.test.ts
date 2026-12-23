import { expect, it } from 'vitest';
import { alongVehicle, placeAboard, ridesAlong } from './along.ts';
import type { CabinFrame } from './cabin.ts';

// a vehicle going 10 m/s towards -z: at z = -10 t
const T = 100_000, zAt = (ms: number) => -10 * (ms - T) / 1000;
const now = T + 5000;
let there = true;
ridesAlong({
    near: 12,
    all: () => (there ? ['v'] : []),
    cabin: () => ({ floor: 0.5, ceil: 2.6, wall: 1.2, front: -5, rear: 5 }),
    frame: (): CabinFrame => ({ x: 0, y: 0, z: zAt(now), yaw: 0, slope: 0 }),
    was(_v, ago, out) { out.x = 0; out.y = 0; out.z = zAt(now - ago); return true; },
});
/** Two samples of somebody at `x`, 2 m behind its middle, as they come: 60 ms after they were true. */
const rider = (x: number) => ({ samples: [now - 260, now - 60].map((t) => ({ t, e: { x, y: 0.5, z: zAt(t - 60) + 2, yaw: 1 } })) });

it('draws somebody inside at their place in the vehicle as it is now', () => {
    const pose = { x: 9, y: 9, z: 9, yaw: 9 };
    expect(alongVehicle(rider(0.4), now, pose, 120)).toBe(true);
    expect(pose.x).toBeCloseTo(0.4, 6);
    expect(pose.y).toBeCloseTo(0.5, 6);
    expect(pose.z).toBeCloseTo(zAt(now) + 2, 6);
    expect(pose.yaw).toBeCloseTo(1, 6);
});

it('leaves the others where their samples put them', () => {
    const pose = { x: 9, y: 9, z: 9, yaw: 9 };
    expect(alongVehicle(rider(3), now, pose, 120)).toBe(false);          // beside it
    there = false;
    expect(alongVehicle(rider(0.4), now, pose, 120)).toBe(false);        // none there
    expect(pose.x).toBe(9);
});

it('draws whoever says their place in it there, however late that comes', () => {
    ridesAlong({ all: () => ['w'], key: () => 'w', cabin: () => ({ floor: 0.5, ceil: 2.6, wall: 1.2, front: -5, rear: 5 }), frame: (): CabinFrame => ({ x: 50, y: 0, z: 0, yaw: Math.PI / 2, slope: 0 }) });
    const e = (z: number) => ({ x: 500, y: 0.5, z: 900, yaw: 0, aboard: placeAboard('w', { x: 0.4, y: 0.5, z }, 1, -1) });
    const pose: { x: number; y: number; z: number; yaw: number; speed?: number } = { x: 9, y: 9, z: 9, yaw: 9 };
    // walking aft, 0.2 m in 0.1 s
    expect(alongVehicle({ samples: [{ t: now - 170, e: e(2) }, { t: now - 70, e: e(2.2) }] }, now, pose, 120)).toBe(true);
    expect([pose.x, pose.z]).toEqual([expect.closeTo(52.1, 6), expect.closeTo(-0.4, 6)]);
    expect(pose.yaw).toBeCloseTo(Math.PI / 2 + 1, 2);
    expect(pose.speed).toBeCloseTo(2, 1);
    // one sample, long ago: still there, standing
    expect(alongVehicle({ samples: [{ t: now - 3000, e: e(2) }] }, now, pose, 120)).toBe(true);
    expect([pose.x, pose.speed]).toEqual([expect.closeTo(52, 6), 0]);
});

it('a rider whose own page has the lift far from ours is not drawn in ours', () => {
    ridesAlong({ all: () => ['l'], key: () => 'l', apart: 3, cabin: () => ({ floor: 0, ceil: 2.3, wall: 0.8, front: -0.8, rear: 0.8 }), frame: (): CabinFrame => ({ x: 5, y: 101, z: 5, yaw: 0, slope: 0 }) });
    const at = (floor: number) => ({ samples: [{ t: now - 200, e: { x: 5, y: floor + 0.5, z: 5, yaw: 0, aboard: placeAboard('l', { x: 0.1, y: 0.5, z: 0 }, 0, -1) } }] });
    const pose = { x: 9, y: 9, z: 9, yaw: 9 };
    expect(alongVehicle(at(106), now, pose, 120)).toBe(false);
    expect(alongVehicle(at(100), now, pose, 120)).toBe(true);
    expect(pose.y).toBeCloseTo(101.5, 6);
});
