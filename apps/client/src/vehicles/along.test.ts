import { expect, it } from 'vitest';
import { alongVehicle, ridesAlong } from './along.ts';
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
