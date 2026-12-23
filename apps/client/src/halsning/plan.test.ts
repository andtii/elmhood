import { expect, test } from 'vitest';
import { BOARD, cover, nice, hash, LOOP, planeAt, PLANES, rocket, rocketsAt, ROCKET_EVERY } from './plan.ts';

test('the planes keep to their loop, a third of it apart, nose along the way they go', () => {
    for (const s of [0, 7.3, 100]) {
        const ps = Array.from({ length: PLANES }, (_, i) => planeAt(i, s));
        for (const p of ps) expect(Math.hypot(p.x - LOOP.x, p.z - LOOP.z)).toBeCloseTo(LOOP.r, 6);
        expect(Math.hypot(ps[0]!.x - ps[1]!.x, ps[0]!.z - ps[1]!.z)).toBeCloseTo(LOOP.r * Math.sqrt(3), 4);
        const p = planeAt(0, s), q = planeAt(0, s + 0.05), way = Math.atan2(q.x - p.x, q.z - p.z);
        expect(Math.abs(Math.atan2(Math.sin(way - p.yaw), Math.cos(way - p.yaw)))).toBeLessThan(0.01);
    }
});

test('rockets are the same on every machine, and go up round the billboard', () => {
    expect(rocket(42)).toEqual(rocket(42));
    expect(hash(1, 2)).not.toBe(hash(2, 1));
    for (let n = 0; n < 200; n++) {
        const r = rocket(n);
        expect(Math.hypot(r.x - BOARD.x, r.z - BOARD.z)).toBeLessThan(BOARD.w / 2 + 12 + 23);
        expect(r.up).toBeGreaterThan(BOARD.bottom + BOARD.h);
    }
    const live = rocketsAt(100, 4);
    expect(live.at(-1)!.at).toBeLessThanOrEqual(100);
    expect(live[0]!.at).toBeGreaterThanOrEqual(96);
    expect(live.length).toBe(Math.floor(4 / ROCKET_EVERY) + 1);
});

test('a photo fills its frame, cropped, never stretched', () => {
    const wide = cover(4000, 2000, 800, 1000);
    expect(wide.sw / wide.sh).toBeCloseTo(0.8, 6);
    expect(wide.sh).toBe(2000);
    expect(wide.sx).toBeCloseTo((4000 - 1600) / 2, 6);
    const tall = cover(1000, 3000, 800, 1000);
    expect(tall.sw).toBe(1000);
    expect(tall.sy + tall.sh).toBeLessThanOrEqual(3000);
});

test('a day in words, without a time zone database', () => {
    expect(nice('2026-12-23')).toBe('onsdag 23 december 2026');
    expect(nice('2027-01-03')).toBe('söndag 3 januari 2027');
    expect(nice('2028-02-29')).toBe('tisdag 29 februari 2028');
});
