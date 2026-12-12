import { describe, expect, it } from 'vitest';
import type { Board, GameInfo } from '@elmhood/protocol';
import { boardNear, waitingAt } from './boards.ts';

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
});
