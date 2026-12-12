import { describe, expect, it } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import { counting, isWaitingHost, myGame, play, playing, setGames } from './state.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'kurragomma', board: '', host: 1, hostName: 'Anna', phase: 'lobby', players: [1, 2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 1, ...o });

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
