import { describe, expect, it } from 'vitest';
import { HIDE_MAX, type Board, type GameInfo } from '@elmhood/protocol';
import { boardSpec, courseLine, hideSpec, inLobby, isReady, readiness, seatCount } from './lobbyRules.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1, 2, 3], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 1, away: [], ...o });
const spot = { x: 0, z: 0 };
const nine: Board = { id: 'nine', kind: 'discgolf', name: 'Discgolf', x: 0, z: 0, holes: [{ n: 1, par: 3, length: 45, tee: spot, basket: spot }, { n: 2, par: 4, length: 120, tee: spot, basket: spot }] };

describe('a game lobby', () => {
    it('sums up the course', () => {
        expect(courseLine(nine)).toBe('2 hål · par 7 · 165 m');
        expect(courseLine({ ...nine, holes: undefined })).toBe('');
        expect(boardSpec(nine).sub).toBe('2 hål · par 7 · 165 m · upp till 4 spelare');
    });
    it('is the same lobby for kurragömma, which needs two and ends with its host', () => {
        const h = hideSpec();
        expect(h.max).toBe(HIDE_MAX);
        expect(h.min).toBe(2);
        expect(h.hostEnds).toBe(true);
        expect(boardSpec(nine).min).toBe(1);
        expect(boardSpec(nine).hostEnds).toBe(false);
    });
    it('shows a small game all its seats, a big one the players and one free', () => {
        expect(seatCount(boardSpec(nine), 1)).toBe(4);
        expect(seatCount(hideSpec(), 1)).toBe(4);
        expect(seatCount(hideSpec(), 6)).toBe(7);
        expect(seatCount(hideSpec(), HIDE_MAX)).toBe(HIDE_MAX);
    });
    it("counts a board game's countdown as lobby, not kurragömma's counting", () => {
        expect(inLobby(game({ phase: 'counting' }))).toBe(true);
        expect(inLobby(game({ kind: 'kurragomma', board: '', phase: 'counting' }))).toBe(false);
        expect(inLobby(game({ kind: 'kurragomma', board: '', phase: 'lobby' }))).toBe(true);
    });
    it('counts the host as ready, and the others when they say so', () => {
        const g = game({ ready: [3] });
        expect(isReady(g, 1)).toBe(true);
        expect(isReady(g, 2)).toBe(false);
        expect(readiness(g)).toEqual({ ready: 2, all: false });
        expect(readiness(game({ ready: [2, 3] }))).toEqual({ ready: 3, all: true });
        expect(readiness(game({ players: [1], ready: [] }))).toEqual({ ready: 1, all: true });
    });
});
