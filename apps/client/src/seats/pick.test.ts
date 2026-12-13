import { describe, expect, it } from 'vitest';
import { REACH, seatNear, sitFeet, upSpot, upSpots } from './pick.ts';
import type { NamedSeat } from './types.ts';

// a stool at (0, 0) facing −z (yaw 0), one at (2, 0), a chair upstairs at (0, 0) 3 m up
const stool = (key: string, x: number, z: number, y = 0, yaw = 0): NamedSeat => ({ key, x, z, y, h: 0.76, yaw });
const seats = [stool('a', 0, 0), stool('b', 2, 0), stool('up', 0, 0, 3)];
const free = () => false;

describe('sitting down', () => {
    it('the nearest seat in reach of its front, on the same floor', () => {
        expect(seatNear(seats, 0.1, 0, -0.9, free)?.key).toBe('a');
        expect(seatNear(seats, 1.8, 0, -0.9, free)?.key).toBe('b');
        expect(seatNear(seats, 0, 3, -0.6, free)?.key).toBe('up');
        expect(seatNear(seats, 0, 1.5, -0.6, free)).toBeNull();      // between the floors
        expect(seatNear(seats, 0, 0, -0.25 - REACH - 0.05, free)).toBeNull();
    });
    it('a seat somebody has is not offered; the next one is', () => {
        expect(seatNear(seats, 0.9, 0, -0.5, (k) => k === 'a')?.key).toBe('b');
        expect(seatNear(seats, 0, 0, -0.5, (k) => k === 'a')).toBeNull();
    });
    it('the feet hang from the seat: a stool lifts them, a low chair not', () => {
        expect(sitFeet(stool('a', 0, 0), 0.42)).toBeCloseTo(0.34);
        expect(sitFeet({ x: 0, z: 0, y: 1, h: 0.42, yaw: 0 }, 0.42)).toBeCloseTo(1);
    });
});

describe('getting up', () => {
    const s = stool('a', 0, 0);
    const from: [number, number] = [5, 5];
    it('in front of the seat when it is clear', () => {
        const [x, z] = upSpot(s, () => true, from);
        expect(x).toBeCloseTo(0); expect(z).toBeCloseTo(-0.65);
    });
    it('a booth: a table in front and a wall behind, out by the side', () => {
        // the table: z in [-1.4, -0.3]; the wall: z > 0.4; the booth's other end: x < -0.4
        const clear = (x: number, z: number) => !(z < -0.3 && z > -1.4 && Math.abs(x) < 1.2) && z < 0.4 && x > -0.4;
        const [x, z] = upSpot(s, clear, from);
        expect(x).toBeGreaterThan(0.5);        // to the sitter's right
        expect(z).toBeGreaterThan(-0.3);
    });
    it('a stool with its back to a wall and somebody in front: beside it', () => {
        const clear = (x: number, z: number) => z < 0.4 && Math.hypot(x, z + 0.75) > 0.5;
        const [x] = upSpot(s, clear, from);
        expect(Math.abs(x)).toBeGreaterThan(0.5);
    });
    it('nowhere clear: back where one sat down from', () => {
        expect(upSpot(s, () => false, from)).toEqual(from);
    });
    it('turned seats turn their places with them', () => {
        const turned = upSpots(stool('t', 0, 0, 0, Math.PI / 2))[0]!;     // facing −x
        expect(turned[0]).toBeCloseTo(-0.65); expect(turned[1]).toBeCloseTo(0);
    });
});

import { sitsOn } from './others.ts';
describe('who sits on a seat', () => {
    const s: NamedSeat = { key: 'a', x: 0, z: 0, y: 0, h: 0.76, yaw: 0 };
    it('somebody in the sit pose on it, at its height', () => {
        expect(sitsOn(s, 0.1, 0.34, 0, 'sit')).toBe(true);
        expect(sitsOn(s, 0.1, 0.34, 0, 'idle')).toBe(false);       // standing beside it
        expect(sitsOn(s, 0.6, 0.34, 0, 'sit')).toBe(false);        // on the next stool
        expect(sitsOn(s, 0, 3.3, 0, 'sit')).toBe(false);           // upstairs
    });
});

import { hallSeats } from './HallSeats.tsx';
describe('a hall\'s seats', () => {
    const hall = (id: string, x: number, n: number) => ({ id, name: id, floor: [[x - 2, -2], [x + 2, -2], [x + 2, 2], [x - 2, 2]] as [number, number][], floorY: 0, ceilingY: 3, boards: [], doors: [],
        seats: Array.from({ length: n }, (_, i) => ({ x: x + i, z: 0, y: 0, h: 0.47, yaw: 0 })) });
    it('near halls offer theirs, named by hall and number; far ones and halls without seats none', () => {
        const got = hallSeats([hall('blackbird', 0, 3), hall('far', 500, 2), { ...hall('none', 1, 0) }], 5, 5);
        expect([...got.keys()]).toEqual(['blackbird']);
        expect(got.get('blackbird')!.map((s) => s.key)).toEqual(['room/blackbird/0', 'room/blackbird/1', 'room/blackbird/2']);
    });
});
