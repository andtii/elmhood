import { describe, expect, it } from 'vitest';
import { lift } from '@elmhood/protocol';
import { goingDown, MAX, onHill, OFF_AFTER, sitDown, SLED_HILLS, sledStep, sledWeather, slopeAt, stopped, type Sled } from './sled.ts';

const hill = SLED_HILLS.find((h) => h.name === 'Paradisbacken')!;
/** The hill alone on flat ground at 150 m. */
const ground = (x: number, z: number) => 150 + lift(hill, x, z);

/** Sits down walking (3 m/s) at (x, z) toward `aim` and slides; returns where it stopped. */
function run(x: number, z: number, aim: number, brake = false) {
    const p: Sled = sitDown(-3 * Math.sin(aim), -3 * Math.cos(aim), aim);
    let t = 0, top = 0;
    while (t < 60 && !(t > 1 && stopped(p))) {
        sledStep(p, slopeAt(ground, x, z), { aim, brake, loose: !onHill(x, z) }, 1 / 60);
        x += p.vx / 60; z += p.vz / 60; t += 1 / 60;
        top = Math.max(top, Math.hypot(p.vx, p.vz));
    }
    return { x, z, t, top, p };
}

describe('pulka', () => {
    it('Paradisbacken is a sledding hill', () => {
        expect(hill.sled).toBe(true);
        expect(onHill(hill.x, hill.z)).toBe(hill);
        expect(onHill(hill.x + hill.r * 1.1, hill.z)).toBeNull();
        expect(onHill(hill.x + hill.r * 1.1, hill.z, true)).toBe(hill);
    });

    it('needs snow on the ground, and keeps the hill a sledding hill while a little is left', () => {
        expect(sledWeather(0.1, false)).toBe(false);
        expect(sledWeather(0.35, false)).toBe(true);
        expect(sledWeather(0.25, true)).toBe(true);
        expect(sledWeather(0.1, true)).toBe(false);
    });

    it('sits down for a walk down the slope, not up it, across it or on the flat top', () => {
        const s = slopeAt(ground, hill.x + 60, hill.z);    // east side: downhill is +x
        expect(s.gx).toBeLessThan(-0.2);
        expect(goingDown(2, 0, s)).toBe(true);
        expect(goingDown(-2, 0, s)).toBe(false);
        expect(goingDown(0, 2, s)).toBe(false);
        expect(goingDown(0.5, 0, s)).toBe(false);          // too slow: just stepping
        expect(goingDown(2, 0, slopeAt(ground, hill.x + 3, hill.z))).toBe(false);
    });

    it('slides from near the top down and out onto the flat, and stops there by itself', () => {
        // east, facing east: yaw -π/2 (forward = (-sin, -cos) = (1, 0))
        const r = run(hill.x + 25, hill.z, -Math.PI / 2);
        expect(r.top).toBeGreaterThan(7);
        expect(r.top).toBeLessThanOrEqual(MAX);
        expect(r.x).toBeGreaterThan(hill.x + hill.r);       // out past the foot
        expect(r.x).toBeLessThan(hill.x + hill.r + 25);     // the loose snow stops it short of the road
        expect(Math.abs(r.z - hill.z)).toBeLessThan(1);
        expect(r.p.still).toBeGreaterThanOrEqual(OFF_AFTER);
    });

    it('braking stops it sooner', () => {
        const free = run(hill.x + 25, hill.z, -Math.PI / 2), braked = run(hill.x + 25, hill.z, -Math.PI / 2, true);
        expect(braked.x).toBeLessThan(free.x - 20);
    });

    it('turns toward where the rider looks, and goes where it points', () => {
        const p = sitDown(8, 0, 0);
        expect(p.yaw).toBeCloseTo(-Math.PI / 2);
        for (let i = 0; i < 60; i++) sledStep(p, { gx: 0, gz: 0 }, { aim: -Math.PI / 2 - 0.6, brake: false }, 1 / 60);
        expect(p.yaw).toBeLessThan(-Math.PI / 2 - 0.4);
        expect(p.vz).toBeGreaterThan(0.5);                  // turned right, toward +z
        expect(Math.hypot(p.vx, p.vz)).toBeGreaterThan(5);
    });
});
