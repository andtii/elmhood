import { describe, expect, it } from 'vitest';
import { END_SHOWN_MS, EndScreen, seatFor, sideOf, sidePeople, sideWord, takesKey, teams } from './sides.ts';

describe('the keys of a match', () => {
    it('takes its own keys while it is played', () => {
        for (const k of ['KeyE', 'KeyK', 'KeyJ', 'Space', 'KeyW', 'ShiftLeft']) expect(takesKey(k, null, true)).toBe(true);
    });
    it('leaves the town its other keys, and all of them when no match is played', () => {
        expect(takesKey('KeyM', null, true)).toBe(false);
        expect(takesKey('Escape', null, true)).toBe(false);
        expect(takesKey('KeyE', null, false)).toBe(false);
    });
    it('leaves text fields alone', () => {
        expect(takesKey('KeyE', { tagName: 'INPUT' }, true)).toBe(false);
        expect(takesKey('KeyE', { tagName: 'TEXTAREA' }, true)).toBe(false);
        expect(takesKey('KeyE', { tagName: 'DIV', isContentEditable: true }, true)).toBe(false);
        expect(takesKey('KeyE', { tagName: 'CANVAS' }, true)).toBe(true);
    });
});

describe('who plays which side', () => {
    it('host on side 0, the other on side 1', () => {
        expect(sidePeople([5, 9], 5, 0)).toEqual([5, 9]);
        expect(sidePeople([5, 9], 9, 1)).toEqual([5, 9]);
    });
    it('after the host left, the one who stays keeps side 1 and the computer has side 0', () => {
        // players is [9] now: 9 is first there but plays side 1
        expect(sidePeople([9], 9, 1)).toEqual([undefined, 9]);
    });
    it('alone from the start', () => {
        expect(sidePeople([5], 5, 0)).toEqual([5, undefined]);
    });
});

describe('the seat after a reload', () => {
    it('is the kept one for the same game, though we are first in players now', () => {
        expect(seatFor(3, [9], 9, { game: 3, seat: 1 })).toBe(1);
    });
    it('is our place in players without a kept one, or one of another game', () => {
        expect(seatFor(3, [5, 9], 9, null)).toBe(1);
        expect(seatFor(3, [9], 9, { game: 2, seat: 1 })).toBe(0);
        expect(seatFor(3, [9], 9, { game: 3 })).toBe(0);
    });
});

describe('the keys of another game on the relay', () => {
    it('takes only the keys it is given', () => {
        const own = new Set(['KeyE', 'Space']);
        expect(takesKey('KeyE', null, true, own)).toBe(true);
        expect(takesKey('ShiftLeft', null, true, own)).toBe(false);
    });
});

describe('the end screen of a match', () => {
    it('goes by itself after a while', () => {
        const s = new EndScreen();
        s.open(1000);
        expect(s.goes(1000 + END_SHOWN_MS - 1, false)).toBe(false);
        expect(s.goes(1000 + END_SHOWN_MS, false)).toBe(true);
    });
    it('goes on Esc', () => {
        const s = new EndScreen();
        s.open(0);
        s.escape();
        expect(s.goes(10, false)).toBe(true);
    });
    it('goes on a move, but not on a stick still held from the match', () => {
        const s = new EndScreen();
        s.open(0);
        expect(s.goes(10, true)).toBe(false);
        expect(s.goes(20, true)).toBe(false);
        expect(s.goes(30, false)).toBe(false);
        expect(s.goes(40, true)).toBe(true);
    });
    it('starts again for the next match', () => {
        const s = new EndScreen();
        s.open(0);
        s.escape();
        s.open(100);
        expect(s.goes(110, true)).toBe(false);
    });
});

describe('the sides of a team game', () => {
    const g = { players: [4, 9, 2, 7], sides: [0, 0, 1, 0] };
    it('are the lobby\'s', () => {
        expect(sideOf(g, 9)).toBe(0);
        expect(sideOf(g, 2)).toBe(1);
        expect(teams(g)).toEqual([[4, 9, 7], [2]]);
    });
    it('go by the order of the players in a game without them', () => {
        expect(sideOf({ players: [4, 9] }, 9)).toBe(1);
        expect(teams({ players: [4, 9, 2] })).toEqual([[4, 2], [9]]);
    });
    it('are called by who plays them', () => {
        expect(sideWord(0, 0, false)).toBe('Ditt lag');            // alone against the computer
        expect(sideWord(1, 0, false)).toBe('Datorn');
        expect(sideWord(0, 0, true)).toBe('Du');                    // alone against people
        expect(sideWord(1, 0, true)).toBe('Motståndarna');
        expect(sideWord(0, 0, true, true)).toBe('Ditt lag');       // with teammates
        expect(sideWord(1, 1, false, true)).toBe('Ditt lag');
    });
});
