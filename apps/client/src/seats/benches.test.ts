import { describe, expect, it } from 'vitest';
import { benchSeats } from './benches.ts';

describe('benches as seats', () => {
    const props = [
        { id: 'n1', kind: 'bench', p: [10, 0] as [number, number], a: 0 },
        { id: 'n2', kind: 'bench', p: [0, 10] as [number, number], a: Math.PI / 2 },
        { id: 'n3', kind: 'waste_basket', p: [1, 1] as [number, number] },
        { id: 'n4', kind: 'bench', p: [500, 0] as [number, number], a: 0 },
    ];
    const seats = benchSeats(props, 0, 0, 60, () => 140);
    it('three places along each bench near, on its ground, named by the bench', () => {
        expect(seats.map((s) => s.key)).toEqual(['room/bench-n1/0', 'room/bench-n1/1', 'room/bench-n1/2', 'room/bench-n2/0', 'room/bench-n2/1', 'room/bench-n2/2']);
        expect(seats.every((s) => s.y === 140 && s.h === 0.46)).toBe(true);
    });
    it('the sitter faces the way the bench\'s front does, the places run along it', () => {
        const [l, m, r] = seats.slice(0, 3);
        // a = 0: front towards +z, so the sitter faces +z: forward (−sin yaw, −cos yaw) = (0, 1)
        expect(-Math.sin(m!.yaw)).toBeCloseTo(0); expect(-Math.cos(m!.yaw)).toBeCloseTo(1);
        expect(l!.x).toBeCloseTo(10 - 0.55); expect(r!.x).toBeCloseTo(10 + 0.55);
        expect(l!.z).toBeCloseTo(m!.z); expect(m!.z).toBeCloseTo(0.02);
        // turned a quarter: front towards +x, the places along z
        const t = seats[4]!;
        expect(-Math.sin(t.yaw)).toBeCloseTo(1);
        expect(seats[3]!.x).toBeCloseTo(seats[5]!.x);
    });
    it('no ground under it yet: none', () => {
        expect(benchSeats(props, 0, 0, 60, () => null)).toEqual([]);
    });
});
