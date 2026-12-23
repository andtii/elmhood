import { expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { frameMatrix, toLocal, toWorld } from './cabin.ts';
import { afloat } from './float.ts';

it('heaves and leans with the water at rest, less for a heavier hull', () => {
    const plane = (x: number, z: number) => 0.1 + x * 0.04 - z * 0.03;
    const boat = (l: number) => afloat({ y: 0, slope: 0, roll: 0 }, plane, 60, 130, 0, 0, 0, l, 1, 0, 0);
    const small = boat(2.4), big = boat(6);
    expect(big.y).toBeGreaterThan(130);
    expect(big.y).toBeLessThan(small.y);
    expect(big.slope).toBeGreaterThan(0);
    expect(big.roll).toBeGreaterThan(big.slope);
    expect(big.roll).toBeLessThan(small.roll);
});

it('banks into a turn, lifts its bow and keeps deck and passenger in the same frame', () => {
    const f = { x: 10, y: 0, z: -13, slope: 0, roll: 0, yaw: 2.3 };
    for (const turn of [-1, 1]) {
        afloat(f, () => 0, 32, 136.38, f.x, f.z, f.yaw, 6, 1.8, 12, turn / 150);
        expect(f.roll * turn).toBeGreaterThan(0.03);
        expect(f.slope).toBeGreaterThan(0.02);
        const point = new Vector3(1.4, 0.52, -2);
        const world = point.clone().applyMatrix4(frameMatrix(f, new Matrix4()));
        expect(world.distanceTo(toWorld(f, point.x, point.y, point.z, new Vector3()))).toBeLessThan(1e-10);
        expect(point.distanceTo(toLocal(f, world.x, world.y, world.z, new Vector3()))).toBeLessThan(1e-10);
    }
});
