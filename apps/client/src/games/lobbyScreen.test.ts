import { describe, expect, it } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import { courseMap, sessionsOf, sessionState, windFrom, windWord } from './lobbyScreen.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1048576, kind: 'discgolf', board: 'nine', host: 1, hostName: 'Anna', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 3, away: [], ...o });

describe("a game's own lobby", () => {
    it("lists that game's sessions at its board, those with seats first, waiting before playing", () => {
        const list = [
            game({ id: 1, phase: 'playing', hole: 4, players: [1, 2, 3, 4], seats: 0 }),
            game({ id: 2, phase: 'playing', hole: 2, players: [5], seats: 3 }),
            game({ id: 3, players: [6, 7], seats: 2 }),
            game({ id: 4, phase: 'over', players: [8], seats: 0 }),
            game({ id: 5, kind: 'kurragomma', board: '', players: [9, 10] }),
            game({ id: 6, board: 'other', players: [11] }),
        ];
        expect(sessionsOf(list, 'discgolf', 'nine').map((g) => g.id)).toEqual([3, 2, 1]);
        expect(sessionsOf(list, 'discgolf', '').map((g) => g.id)).toEqual([3, 6, 2, 1]);
        expect(sessionsOf(list, 'kurragomma', '').map((g) => g.id)).toEqual([5]);
        expect(sessionsOf(list, 'discgolf', '', 2).length).toBe(2);
    });

    it('says where a session is', () => {
        expect(sessionState(game({}), 9)).toBe('Väntar på spelare');
        expect(sessionState(game({ phase: 'counting' }), 9)).toBe('Börjar');
        expect(sessionState(game({ phase: 'playing', hole: 3 }), 9)).toBe('Hål 4 av 9');
        expect(sessionState(game({ kind: 'kurragomma', phase: 'counting' }), 0)).toBe('Räknar');
        expect(sessionState(game({ kind: 'kurragomma', phase: 'seeking' }), 0)).toBe('Letar');
    });

    it('names the wind as SMHI does, and where it comes from', () => {
        expect(windFrom(0)).toBe('N');
        expect(windFrom(225)).toBe('SV');
        expect(windFrom(350)).toBe('N');
        expect(windFrom(-90)).toBe('V');
        expect(windWord(0.1)).toBe('Lugnt');
        expect(windWord(2)).toBe('Svag vind');
        expect(windWord(5)).toBe('Måttlig vind');
        expect(windWord(10)).toBe('Frisk vind');
        expect(windWord(15)).toBe('Hård vind');
    });

    it('draws a course north up, the same scale both ways, inside its box', () => {
        const holes = [
            { tee: { x: 0, z: 0 }, basket: { x: 0, z: -100 } },               // north
            { tee: { x: 0, z: -100 }, via: [{ x: 25, z: -100 }], basket: { x: 50, z: -100 } }, // then east
        ];
        const m = courseMap(holes, 200, 120, 10);
        expect(m.map((h) => h.n)).toEqual([1, 2]);
        const [t1, b1] = [m[0]!.pts[0]!, m[0]!.pts[1]!];
        expect(b1[1]).toBeLessThan(t1[1]);                                     // north is up
        expect(m[1]!.pts[2]![0]).toBeGreaterThan(m[1]!.pts[0]![0]);           // east is right
        expect(m[1]!.pts.length).toBe(3);                                      // the bend is drawn
        const len = t1[1] - b1[1], wide = m[1]!.pts[2]![0] - m[1]!.pts[0]![0];
        expect(len / wide).toBeCloseTo(2, 1);                                  // same scale: 100 m vs 50 m
        for (const h of m) for (const [x, y] of h.pts) { expect(x).toBeGreaterThanOrEqual(10); expect(x).toBeLessThanOrEqual(190); expect(y).toBeGreaterThanOrEqual(10); expect(y).toBeLessThanOrEqual(110); }
        expect(courseMap([], 100, 100, 5)).toEqual([]);
    });
});
