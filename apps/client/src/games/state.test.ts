import { describe, expect, it } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import { backText, counting, isAway, isWaitingHost, myGame, onWelcome, play, playing, setGames } from './state.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'kurragomma', board: '', host: 1, hostName: 'Anna', phase: 'lobby', players: [1, 2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 1, away: [], ...o });

describe('kurragömma state', () => {
    it('knows my game, the glowing host, and when flying is off', () => {
        play.myId = 2;
        setGames([game({})]);
        expect(myGame()?.id).toBe(1);
        expect(isWaitingHost(1)).toBe(true);
        expect(playing()).toBe(false);
        setGames([game({ phase: 'counting', seeker: 2, left: 30000 })]);
        expect(isWaitingHost(1)).toBe(false);
        expect(playing()).toBe(true);
        expect(counting()).toBe(true);
        play.myId = 1;
        expect(counting()).toBe(false);
        setGames([game({ phase: 'over', winner: 'hiders' })]);
        expect(playing()).toBe(false);
        play.myId = 3;
        expect(myGame()).toBeNull();
    });
});

describe('coming back to a game', () => {
    it('says so after a new connection puts me back in a round, not otherwise', () => {
        play.myId = 7;
        setGames([game({ kind: 'discgolf', board: 'nine', phase: 'playing', players: [7, 2], hole: 2 })]);
        expect(backText()).toBe('');                                    // no new connection
        onWelcome();
        play.myId = 9;                                                  // the new connection's id
        setGames([game({ kind: 'discgolf', board: 'nine', phase: 'playing', players: [9, 2], hole: 2 })]);
        expect(backText()).toBe('Du är tillbaka i rundan · hål 3');
        onWelcome();
        play.myId = 11;
        setGames([game({ kind: 'discgolf', board: 'nine', phase: 'playing', players: [9, 2], hole: 2 })]);
        expect(backText()).toBe('');                                    // the seat was given up
    });

    it('marks the players whose seat is held', () => {
        const g = game({ players: [1, 2], away: [2] });
        expect(isAway(g, 2)).toBe(true);
        expect(isAway(g, 1)).toBe(false);
        setGames([{ ...game({}), away: undefined as unknown as number[] }]);   // a server from before held seats
        expect(isAway(play.games[0]!, 1)).toBe(false);
    });
});
