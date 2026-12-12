import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestGroup } from './hub.ts';
import type { GameInfo } from './messages.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 3, away: [], ...o });

test('quick match takes the fullest waiting group with a seat, then the oldest', () => {
    const list = [game({ id: 1, players: [1] }), game({ id: 2, players: [2, 3] }), game({ id: 3, players: [4, 5, 6, 7], seats: 0 }), game({ id: 4, players: [8, 9] })];
    assert.equal(bestGroup(list, 'discgolf', 99)?.id, 2);
});

test('else a round being played that takes one more, the smallest first', () => {
    const list = [
        game({ id: 1, phase: 'playing', players: [1, 2, 3], seats: 1, hole: 2 }),
        game({ id: 2, phase: 'playing', players: [4], seats: 3, hole: 5 }),
        game({ id: 3, phase: 'playing', players: [5], seats: 0, hole: 8 }),
        game({ id: 4, phase: 'over', players: [6], seats: 0 }),
    ];
    assert.equal(bestGroup(list, 'discgolf', 99)?.id, 2);
});

test('never my own group, nor another kind; null when nothing is open', () => {
    const list = [game({ id: 1, players: [99] }), game({ id: 2, kind: 'kurragomma', board: '', players: [3] })];
    assert.equal(bestGroup(list, 'discgolf', 99), null);
    assert.equal(bestGroup(list, 'kurragomma', 99)?.id, 2);
    assert.equal(bestGroup([], 'discgolf', 99), null);
});
