import { expect, test } from 'vitest';
import type { HandDoor } from '@elmhood/town-kit';
import { angleOf, doorFor, opensFor, swing, wayOpen } from './doors.ts';

const door = (x: number, z: number, o: Partial<HandDoor> = {}): HandDoor => ({ x, y: 10, z, nx: 0, nz: 1, w: 1, h: 2.1, double: false, glazed: 0.8, colour: 0, way: false, ...o });

test('a shop has the nearest hand-made door in its wall', () => {
    const near = door(0.5, 0), doors = [door(-2, 0), near, door(0.2, 0, { nz: -1 }), door(0, 0, { y: 13 }), door(9, 0)];
    expect(doorFor(doors, 0, 10, 0, 0, 1)).toBe(near);
    expect(doorFor([door(9, 0)], 0, 10, 0, 0, 1)).toBe(null);
});

test('a door into a room opens for players at any hour, for the townsfolk while the place is open', () => {
    expect(opensFor({ open: false, way: true })).toEqual({ players: true, people: false });
    expect(opensFor({ open: true, way: true })).toEqual({ players: true, people: true });
    expect(opensFor({ open: false, way: false })).toEqual({ players: false, people: false });
    expect(opensFor({ open: true, way: false })).toEqual({ players: true, people: true });
});

test('a pub\'s second door goes by the pub beside it', () => {
    const d = door(0, 0, { way: true }), at = (x: number, open: boolean, nz = 1) => ({ x, z: 0, nx: 0, nz, open });
    expect(wayOpen(d, [at(2, false)])).toBe(false);
    expect(wayOpen(d, [at(2, false), at(-3, true)])).toBe(true);
    expect(wayOpen(d, [at(9, false), at(1, false, -1)])).toBe(true);     // nobody's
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
