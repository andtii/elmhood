import { beforeEach, describe, expect, it } from 'vitest';
import { BOARD_LEAVE, type GameInfo } from '@elmhood/protocol';
import { againAt, askText, overText, asksFirst, walkedOff } from './leaveRules.ts';
import { iPlayIn, myGame, play, putAway, setAside, setGames, takeBack } from './state.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'pool', board: 'pub', host: 1, hostName: 'Anna', phase: 'playing', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: 0, seats: 1, away: [], ...o });

beforeEach(() => { play.myId = 1; play.games = []; putAway.games = []; });

describe('"Lämna"', () => {
    it('asks first only when somebody else plays', () => {
        expect(asksFirst(null, 1)).toBe(false);
        expect(asksFirst(game({}), 1)).toBe(false);                             // alone, or against the computer
        expect(asksFirst(game({ players: [1, 2] }), 1)).toBe(true);
        expect(asksFirst(game({ players: [1, 2], phase: 'lobby' }), 1)).toBe(false);
        expect(asksFirst(game({ players: [1, 2], phase: 'over' }), 1)).toBe(false);
        expect(askText('pool')).toBe('Lämna partiet?');
        expect(askText('innebandy')).toBe('Lämna matchen?');
        expect([overText('innebandy'), overText('kurragomma'), overText('discgolf')]).toEqual(['Matchen är slut', 'Leken är slut', 'Rundan är slut']);
    });

    it('is out of the game at once, before the server says so', () => {
        setGames([game({ players: [1, 2] })]);
        expect(iPlayIn(1)).toBe(true);
        setAside(1);
        expect(myGame()).toBeNull();
        expect(iPlayIn(1)).toBe(false);
        // a table of four goes on, and one may sit down again
        takeBack(1);
        expect(myGame()?.id).toBe(1);
    });

    it('keeps no game from an old card: left out by the server, or over', () => {
        setGames([game({ players: [2] })]);
        expect(iPlayIn(1)).toBe(false);
        setGames([game({ phase: 'over' })]);
        expect(iPlayIn(1)).toBe(false);
        setGames([]);
        expect(iPlayIn(1)).toBe(false);
    });

    it('closes a result without hiding the next game at the same table', () => {
        setGames([game({ phase: 'over' }), game({ id: 2 })]);
        setAside(1);
        expect(myGame()?.id).toBe(2);
        setAside(2);
        expect(myGame()).toBeNull();
    });
});

describe('"Ny frame"', () => {
    it('sits down with whoever began one at the table, else begins one', () => {
        expect(againAt([game({ phase: 'over', players: [1, 2], seats: 0 })], 'pub', 1)).toEqual({ action: 'play' });
        expect(againAt([game({ phase: 'over' }), game({ id: 7, players: [2] })], 'pub', 1)).toEqual({ action: 'join', game: 7 });
        expect(againAt([game({ id: 7, players: [2] })], 'elsewhere', 1)).toEqual({ action: 'play' });
        expect(againAt([game({ id: 7, players: [2, 3], seats: 0 })], 'pub', 1)).toEqual({ action: 'play' });
    });
});

it('knows when one has walked away from the table', () => {
    expect(walkedOff(null, 0, 0)).toBe(false);
    expect(walkedOff({ x: 10, z: 10 }, 10 + BOARD_LEAVE - 1, 10)).toBe(false);
    expect(walkedOff({ x: 10, z: 10 }, 10 + BOARD_LEAVE + 1, 10)).toBe(true);
});
