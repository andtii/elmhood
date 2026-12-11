import { describe, expect, it } from 'vitest';
import type { Board, GameInfo } from '@elmhood/protocol';
import { courseLine, isReady, readiness } from './lobbyRules.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1, 2, 3], seeker: -1, found: [], left: 0, winner: '', ready: [], ...o });
const spot = { x: 0, z: 0 };

describe('a board lobby', () => {
    it('sums up the course', () => {
        const b: Board = { id: 'nine', kind: 'discgolf', name: 'Discgolf', x: 0, z: 0, holes: [{ n: 1, par: 3, length: 45, tee: spot, basket: spot }, { n: 2, par: 4, length: 120, tee: spot, basket: spot }] };
        expect(courseLine(b)).toBe('2 hål · par 7 · 165 m');
        expect(courseLine({ ...b, holes: undefined })).toBe('');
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
