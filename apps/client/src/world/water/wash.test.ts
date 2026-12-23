import { expect, it } from 'vitest';
import { ROPE, TIED } from '../../waterski/track.ts';
import { foamLeft, LIFETIME, passingWash, registerTrail, RIDGE, RIDGE_H, RIDGE_W, section, spread, sprayHeight, wakeAt, washAt } from './wash.ts';

it('puts the same two ridges under the skier at cruise and at full speed', () => {
    const row = section();
    for (const v of [12, 15.5]) {
        const tow = TIED + ROPE, stern = 2.4;
        spread(row, { x: 0, z: tow - stern, yaw: 0, v }, 0.95, stern, (tow - stern) / v, tow);
        expect(row.z).toBeCloseTo(tow);
        expect(row.ridge).toBeCloseTo(RIDGE);
        expect(row.width).toBeCloseTo(RIDGE_W);
        expect(row.height).toBeCloseTo(RIDGE_H);
        expect(wakeAt(-RIDGE)).toBeCloseTo(wakeAt(RIDGE));
    }
});

it('carries wash sideways after passage, widens and dies without a step', () => {
    const row = section(), boat = { x: 4, z: 8, yaw: Math.PI / 2, v: 10 };
    let radius = 0, height = Infinity;
    for (let n = 0; n <= 20; n++) {
        spread(row, boat, 1.6, 6, LIFETIME * n / 20);
        expect(row.x).toBeCloseTo(10);
        expect(row.z).toBeCloseTo(8);
        expect(row.ridge).toBeGreaterThan(radius);
        expect(row.height).toBeLessThan(height);
        radius = row.ridge;
        height = row.height;
    }
    expect(height).toBe(0);
    expect(row.foam).toBe(0);
    spread(row, { ...boat, v: 0 }, 1.6, 6, 0);
    expect(row.height).toBe(0);
});

it('lifts both sides of a passing wake and leaves the water ahead untouched', () => {
    const rows = [section(), section()];
    for (const [i, row] of rows.entries()) spread(row, { x: 0, z: i * 10, yaw: 0, v: 10 }, 1.6, 6, i);
    expect(washAt(rows, 1.6, 3)).toBe(0);
    expect(washAt(rows, 3, 11)).toBeGreaterThan(0.2);
    expect(washAt(rows, 3, 11)).toBeCloseTo(washAt(rows, -3, 11));
    expect(washAt(rows, 10, 11)).toBeLessThan(0.001);
    expect(washAt(rows, 1.6, 18)).toBe(0);
});

it('throws spray higher with speed and brings it back to the lake', () => {
    expect(sprayHeight(0, 15)).toBe(0);
    expect(sprayHeight(0.5, 15)).toBeGreaterThan(sprayHeight(0.5, 5));
    expect(sprayHeight(0.5, 0)).toBe(0);
    expect(sprayHeight(1, 15)).toBeCloseTo(0);
});

it('only passes through water at this lake level and stops with the trail', () => {
    const rows = [section(), section()];
    for (const [i, row] of rows.entries()) spread(row, { x: 0, z: i * 10, yaw: 0, v: 10 }, 1.6, 6, i);
    const trail = { rows, level: 136.38, active: true };
    const release = registerTrail(trail);
    try {
        expect(passingWash(3, 11, 0, trail.level)).toBe(0);
        expect(passingWash(3, 11, 2, 122)).toBe(0);
        expect(passingWash(3, 11, 0.3, trail.level)).toBeCloseTo(washAt(rows, 3, 11) / 2);
        trail.active = false;
        expect(passingWash(3, 11, 2, trail.level)).toBe(0);
        trail.active = true;
    } finally { release(); }
    expect(passingWash(3, 11, 2, trail.level)).toBe(0);
});

it('disperses the foam well before the wave dies out', () => {
    const row = section();
    expect(foamLeft(0)).toBe(1);
    expect(foamLeft(2)).toBeLessThan(0.25);
    spread(row, { x: 0, z: 0, yaw: 0, v: 12 }, 1.8, 6, 4);
    expect(row.foam).toBe(0);
    expect(row.height).toBeGreaterThan(0.04);
});
