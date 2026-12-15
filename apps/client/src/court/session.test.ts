import { describe, expect, it } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import { play } from '../games/state.ts';
import { BOARDS } from '../games/boards.ts';
import { court, courtFrame } from './session.ts';

describe('the match this page plays', () => {
    it('begins anew when we join the match we left, even under its end screen', () => {
        const board = BOARDS.find((b) => b.kind === 'fotboll' && b.court)!;
        expect(board).toBeTruthy();
        const g: GameInfo = {
            id: 1048577, kind: 'fotboll', board: board.id, host: 1, hostName: 'ann', phase: 'playing',
            players: [1, 2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 6, away: [], sides: [0, 1],
        };
        play.myId = 2;
        play.games = [g];
        courtFrame(1 / 60, 0);
        expect(court.on).toBe(true);
        expect(court.seat).toBe(1);
        // we leave: the end screen
        play.games = [{ ...g, players: [1], sides: [0] }];
        courtFrame(1 / 60, 16);
        expect(court.result?.aborted).toBe(true);
        // and join it again while it shows: playing again, for the side the server gave us
        play.games = [{ ...g, players: [1, 2], sides: [0, 0] }];
        courtFrame(1 / 60, 33);
        expect(court.result).toBe(null);
        expect(court.on).toBe(true);
        expect(court.seat).toBe(0);
        play.games = [];
        play.myId = -1;
    });
});
