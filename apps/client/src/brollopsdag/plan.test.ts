import { expect, test } from 'vitest';
import { BOARD, DAY, hash, isOn, LOOP, planeAt, PLANES, rocket, rocketsAt, ROCKET_EVERY, swedishDay } from './plan.ts';

test('only on the day, in Swedish time', () => {
    expect(DAY).toBe('2026-12-23');
    expect(isOn(Date.parse('2026-12-22T22:59:00Z'))).toBe(false);   // 23:59 on the 22nd in Sweden
    expect(isOn(Date.parse('2026-12-22T23:00:00Z'))).toBe(true);    // midnight: the 23rd
    expect(isOn(Date.parse('2026-12-23T22:59:00Z'))).toBe(true);
    expect(isOn(Date.parse('2026-12-23T23:00:00Z'))).toBe(false);   // the 24th: gone by itself
    expect(isOn(Date.parse('2027-01-10T12:00:00Z'), true)).toBe(true);
    expect(swedishDay(Date.parse('2026-12-23T12:00:00Z'))).toBe('2026-12-23');
});

test('the planes keep to their loop, a third of it apart, nose along the way they go', () => {
    for (const s of [0, 7.3, 100]) {
        const ps = Array.from({ length: PLANES }, (_, i) => planeAt(i, s));
        for (const p of ps) expect(Math.hypot(p.x - LOOP.x, p.z - LOOP.z)).toBeCloseTo(LOOP.r, 6);
        expect(Math.hypot(ps[0]!.x - ps[1]!.x, ps[0]!.z - ps[1]!.z)).toBeCloseTo(LOOP.r * Math.sqrt(3), 4);
        // a moment later it is where its nose pointed
        const p = planeAt(0, s), q = planeAt(0, s + 0.05);
        const way = Math.atan2(q.x - p.x, q.z - p.z);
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
