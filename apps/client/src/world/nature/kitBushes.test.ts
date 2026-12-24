import { expect, it } from 'vitest';
import { Color } from 'three';
import { MeshBuilder, bowl, shrubs, type Yard } from '@elmhood/town-kit';
import { BUSH, bushLook } from './bush.ts';
import { allKitBushes, kitBushes } from './kitBushes.ts';

const yard = () => ({ m: new MeshBuilder(), solid: new MeshBuilder(), y: () => 140, month: 7 }) as Yard;

it('takes a row set out by hand instead of its lumps, once, also when its tile is drawn again', () => {
    const b = yard(), pink = new Color('#c9537d');
    shrubs(b, [0, 0], [10, 0], 5, 0.5, pink);
    expect(b.m.geometry().getAttribute('position').count).toBe(0);
    const { version } = kitBushes, list = allKitBushes();
    expect(list.length).toBe(5);
    shrubs(yard(), [0, 0], [10, 0], 5, 0.5, pink);
    expect([kitBushes.version, allKitBushes().length]).toEqual([version, 5]);
    // about as wide as they were given, on the ground, flowering as it was said
    for (const q of list) {
        const wide = q.s * BUSH.wide * bushLook(q.v).wide;
        expect(wide).toBeGreaterThan(0.3); expect(wide).toBeLessThan(0.9);
        expect(q.y).toBeCloseTo(139.95); expect(q.bloom).toEqual([pink.r, pink.g, pink.b]);
    }
});
it('without flowers where none were said', () => {
    shrubs(yard(), [0, 50], [10, 50], 20, 0.5);
    for (const q of allKitBushes().filter((b) => b.z === 50)) expect(q.bloom ?? bushLook(q.v).bloom).toBeNull();
});
it('a bowl of flowers is plants full of them, as high as said, in its own season alone', () => {
    const inBowl = () => allKitBushes().filter((b) => Math.hypot(b.x - 100, b.z - 100) < 1);
    bowl({ ...yard(), month: 1 }, 100, 100, 0);
    expect(inBowl()).toEqual([]);
    bowl(yard(), 100, 100, 0);
    expect(inBowl().length).toBe(3);
    for (const q of inBowl()) { expect(q.full).toBe(true); expect(q.bloom).toBeTruthy(); expect(q.high).toBeGreaterThan(0.4); expect(q.high).toBeLessThan(0.65); expect(q.y).toBeCloseTo(140.5, 1); }
});
