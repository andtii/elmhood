import { describe, expect, it } from 'vitest';
import { aimAt, boardPoint, fitOnBoard, freeSpot, inHall, NOTE_SIZE, noteAt, outsideDoor, spotNear } from './geom.ts';
import type { Hall, HallBoard } from './types.ts';

// a 4 x 2 m board on the wall x = 0, facing +x (you stand at x > 0 looking -x): left to right runs -z
const board: HallBoard = { id: 'b', origin: [0, 10, 2], right: [0, 0, -1], width: 4, height: 2 };

describe('halls', () => {
    it('aims at the board from in front, not from behind', () => {
        const hit = aimAt(board, [3, 11, 0], [-1, 0, 0])!;
        expect(hit.u).toBeCloseTo(0.5); expect(hit.v).toBeCloseTo(0.5); expect(hit.dist).toBeCloseTo(3);
        expect(aimAt(board, [-3, 11, 0], [1, 0, 0])).toBeNull();
        expect(aimAt(board, [9, 11, 0], [-1, 0, 0])).toBeNull(); // too far
        expect(aimAt(board, [3, 11, 5], [-1, 0, 0])).toBeNull(); // beside it
    });
    it('board points sit on the wall, out in front along the normal', () => {
        expect(boardPoint(board, 0.5, 0.5, 0.1)).toEqual([0.1, 11, 0]);
    });
    it('picks the latest note under the aim', () => {
        const notes = [{ id: 1, u: 0.5, v: 0.5 }, { id: 2, u: 0.52, v: 0.5 }, { id: 3, u: 0.1, v: 0.1 }];
        expect(noteAt(board, notes, 0.51, 0.5)?.id).toBe(2);
        expect(noteAt(board, notes, 0.9, 0.9)).toBeNull();
    });
    it('keeps notes on the board, and finds an empty spot', () => {
        expect(fitOnBoard(board, 0, 1).u).toBeGreaterThanOrEqual(NOTE_SIZE / 2 / 4);
        const s = freeSpot(board, [{ u: 0.1, v: 0.8 }]);
        expect(Math.hypot((s.u - 0.1) * 4, (s.v - 0.8) * 2)).toBeGreaterThan(1.5);
    });
    it('knows when the player is in the hall', () => {
        const h: Hall = { id: 'h', name: 'H', floor: [[0, 0], [10, 0], [10, 10], [0, 10]], floorY: 5, ceilingY: 9, boards: [], doors: [] };
        expect(inHall(h, 5, 5, 5)).toBe(true);
        expect(inHall(h, 5, 12, 5)).toBe(false);
        expect(inHall(h, 15, 5, 5)).toBe(false);
        // a door in the wall x = 10: outside is +x, and you face back towards -x
        const o = outsideDoor(h, { centre: [10, 5, 5], along: [0, 0, 1], width: 2, height: 2.5 });
        expect(o.x).toBeCloseTo(15); expect(o.z).toBeCloseTo(5);
        expect(-Math.sin(o.yaw)).toBeCloseTo(-1); expect(-Math.cos(o.yaw)).toBeCloseTo(0);
    });
    it('puts a note aimed at another one next to it, never on top', () => {
        const b: HallBoard = { id: 't', origin: [0, 0, 0], right: [1, 0, 0], width: 6, height: 2.1 };
        const up = [{ u: 0.5, v: 0.5 }];
        expect(spotNear(b, up, 0.2, 0.5)).toEqual({ u: 0.2, v: 0.5 });
        const q = spotNear(b, up, 0.5, 0.5);
        expect(Math.hypot((q.u - 0.5) * 6, (q.v - 0.5) * 2.1)).toBeGreaterThanOrEqual(NOTE_SIZE);
        expect(Math.hypot((q.u - 0.5) * 6, (q.v - 0.5) * 2.1)).toBeLessThan(NOTE_SIZE * 1.4);
    });
});
