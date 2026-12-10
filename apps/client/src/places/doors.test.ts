import { expect, test } from 'vitest';
import type { HandDoor } from '@elmhood/town-kit';
import { angleOf, doorFor, swing } from './doors.ts';

const door = (x: number, z: number, o: Partial<HandDoor> = {}): HandDoor => ({ x, y: 10, z, nx: 0, nz: 1, w: 1, h: 2.1, double: false, glazed: 0.8, colour: 0, ...o });

test('a shop has the nearest hand-made door in its wall', () => {
    const near = door(0.5, 0), doors = [door(-2, 0), near, door(0.2, 0, { nz: -1 }), door(0, 0, { y: 13 }), door(9, 0)];
    expect(doorFor(doors, 0, 10, 0, 0, 1)).toBe(near);
    expect(doorFor([door(9, 0)], 0, 10, 0, 0, 1)).toBe(null);
});

test('a door opens for somebody, stays a moment, and closes', () => {
    const s = { open: 0, stay: 0 };
    expect(swing(s, 0.1, false)).toBe(false);
    for (let i = 0; i < 10; i++) swing(s, 0.1, true);
    expect(s.open).toBe(1);
    for (let i = 0; i < 10; i++) swing(s, 0.1, false);
    expect(s.open).toBe(1);
    for (let i = 0; i < 12; i++) swing(s, 0.1, false);
    expect(s.open).toBe(0);
    // somebody coming back while it closes: it opens again
    s.open = 0.4; swing(s, 0.1, true);
    expect(s.open).toBeGreaterThan(0.4);
    expect(angleOf(0)).toBe(0);
    expect(angleOf(1)).toBeLessThan(Math.PI / 2);
});
