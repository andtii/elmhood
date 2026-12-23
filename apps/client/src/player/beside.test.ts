import { expect, it } from 'vitest';
import { INSIDES } from '../trains/inside/rooms.ts';
import { enter, free, type Coach } from '../trains/inside/walk.ts';
import type { CarType } from '../trains/models.ts';
import { APART, beside, JustIn, room, type Other, type Place } from './beside.ts';

const all = () => true;

it('the first in stands in the door, the next beside them, and nobody where there is no floor', () => {
    const at = { x: 0, z: 0 }, on: Place[] = [];
    for (let i = 0; i < 4; i++) { const p = beside(at, { x: 0, z: 1 }, on, (q) => q.z >= 0); expect(room(p, on)).toBeGreaterThanOrEqual(APART); expect(p.z).toBeGreaterThanOrEqual(0); on.push(p); }
    expect(on[0]).toBe(at);
    expect(on[1]!.z).toBeCloseTo(APART + 0.02);
    expect(beside(at, { x: 0, z: 1 }, [at], () => false)).toBe(at);        // no room at all: in the door
});

it('of two in the same moment the later one gives way once they hear of each other, until they walk', () => {
    const at = { x: 0, z: 0 }, hears = (first: boolean) => (): Other[] => [{ ...at, first }], mid = { x: 0, z: 1 };
    const a = new JustIn(), b = new JustIn();
    a.start(); b.start();
    expect(a.tick(0.1, false, at, mid, hears(false), all)).toBeNull();
    const to = b.tick(0.1, false, at, mid, hears(true), all)!;
    expect(room(to, [at])).toBeGreaterThanOrEqual(APART);
    expect(b.tick(0.1, false, to, mid, hears(true), all)).toBeNull();
    b.start();
    expect(b.tick(0.1, true, at, mid, hears(true), all)).toBeNull();
    expect(b.tick(0.1, false, at, mid, hears(true), all)).toBeNull();      // has walked: no more of it
    b.start();
    expect(b.tick(2, false, at, mid, hears(true), all)).toBeNull();        // long in
});

it('through every door of every car two have room beside each other, on the floor', () => {
    const bad: string[] = [];
    for (const [type, made] of Object.entries(INSIDES)) made?.plan.doors.forEach((_, d) => {
        for (const side of [1, -1] as const) {
            const cars: Coach[] = [{ type: type as CarType, len: 26, flip: false }], a = enter(cars, 0, d, side)!, b = enter(cars, 0, d, side, [a])!;
            if (room(b, [a]) < APART || !free(made.plan, b)) bad.push(`${type} ${d} ${side} ${room(b, [a]).toFixed(2)}`);
        }
    });
    expect(bad).toEqual([]);
});
