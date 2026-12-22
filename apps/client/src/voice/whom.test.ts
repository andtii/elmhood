import { describe, expect, test } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import { inGame, playersOf, whomTo } from './whom.ts';

const game = (id: number, players: number[], more: Partial<GameInfo> = {}): GameInfo => ({
    id, kind: 'discgolf', board: 'nine', host: players[0], hostName: '', phase: 'playing', players, seeker: -1, found: [],
    left: 0, winner: '', ready: [], hole: 0, seats: 0, away: [], ...more,
});
const ids = (s: Set<number>) => [...s].sort((a, b) => a - b);

describe('with whom one talks', () => {
    test('those near, a game, a call', () => {
        expect(whomTo(false, false, 'call')).toEqual({ to: 'near', choice: false });
        expect(whomTo(false, true, 'call')).toEqual({ to: 'game', choice: false });
        expect(whomTo(true, false, 'call')).toEqual({ to: 'call', choice: false });
    });
    test('in both the call, until one chooses the game', () => {
        expect(whomTo(true, true, 'call')).toEqual({ to: 'call', choice: true });
        expect(whomTo(true, true, 'game')).toEqual({ to: 'game', choice: true });
    });
    test('a choice from before is nothing without both', () => {
        expect(whomTo(true, false, 'game').to).toBe('call');
        expect(whomTo(false, false, 'game').to).toBe('near');
    });
});

describe('who is in the game', () => {
    test('the others, not one who has dropped out', () => {
        expect(ids(inGame(game(1, [3, 7, 9, 12], { away: [9] }), 7))).toEqual([3, 12]);
    });
    test('alone in it: nobody', () => {
        expect(ids(inGame(game(1, [7]), 7, new Set([4, 5])))).toEqual([]);
    });
    test('a full kurragömma: all eleven others', () => {
        expect(inGame(game(1, Array.from({ length: 12 }, (_, i) => i + 1), { kind: 'kurragomma', board: '' }), 5).size).toBe(11);
    });
    test('everybody who plays or waits to, not in a game that is over', () => {
        expect(ids(playersOf([game(1, [1, 2]), game(2, [5], { phase: 'lobby' }), game(3, [8, 9], { phase: 'over' })], new Set([99])))).toEqual([1, 2, 5]);
    });
});
