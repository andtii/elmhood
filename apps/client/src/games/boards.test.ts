import { describe, expect, it } from 'vitest';
import type { Board, GameInfo } from '@elmhood/protocol';
import { atTable, boardNear, waitingAt } from './boards.ts';

const nine: Board = { id: 'nine', kind: 'discgolf', name: 'Discgolf, 9 hål', x: 537.4, z: 687.1 };
const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 1, away: [], ...o });

describe('boards', () => {
    it('finds the board you stand by', () => {
        expect(boardNear(540, 690, 8, [nine])?.id).toBe('nine');
        expect(boardNear(560, 690, 8, [nine])).toBeNull();
    });
    it('offers the waiting game while it has room', () => {
        expect(waitingAt(nine, [game({})])?.id).toBe(1048576);
        expect(waitingAt(nine, [game({ players: [1, 2, 3, 4] })])).toBeNull();
        expect(waitingAt(nine, [game({ phase: 'playing' })])).toBeNull();
        expect(waitingAt(nine, [game({ board: 'other' })])).toBeNull();
    });
    it('knows a game being played at a table from one out in the town, or one not begun', () => {
        const shuf: Board = { id: 'shuf', kind: 'shuffleboard', name: 'S', x: 0, z: 0, table: { x: 0, y: 0, z: 0, yaw: 0, length: 4.3, width: 0.75 } };
        const at = (o: Partial<GameInfo>) => atTable(game({ kind: 'shuffleboard', board: 'shuf', phase: 'playing', ...o }), [nine, shuf]);
        expect(at({})).toBe(true);
        expect(at({ phase: 'lobby' })).toBe(false);
        expect(at({ phase: 'over' })).toBe(false);
        expect(at({ board: 'nine', kind: 'discgolf' })).toBe(false);
        expect(atTable(null, [shuf])).toBe(false);
    });
});
