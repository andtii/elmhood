// Every game has the bar with its way out, and the sound switch is one with the menu's (#1267).
import { beforeEach, describe, expect, it } from 'vitest';
import { type GameInfo } from '@elmhood/protocol';
import { ambience, ambienceGain, setAmbienceVolume } from '../ambience/store.ts';
import { SOUND_KEY } from './GameBar.tsx';
import { gameNow, gameScreen, isOn } from './gameScreen.ts';
import { play, putAway } from './state.ts';

const game = (o: Partial<GameInfo>): GameInfo => ({ id: 1, kind: 'pool', board: 'pub', host: 1, hostName: 'Anna', phase: 'playing', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: 0, seats: 1, away: [], ...o });
beforeEach(() => { play.myId = 1; play.games = []; putAway.games = []; });

describe('the bar', () => {
    it('is there from the countdown until the game is over', () => {
        for (const phase of ['counting', 'playing', 'seeking'] as const) expect(isOn(game({ phase }))).toBe(true);
        for (const phase of ['lobby', 'over'] as const) expect(isOn(game({ phase }))).toBe(false);
        expect(gameNow()).toBeNull();
        play.games = [game({ kind: 'fotboll' })];
        expect(gameNow()).toMatchObject({ full: false });
    });

    it("is there while a game's own screen is up, the result too, and leaves its way", () => {
        let up = false, left = 0;
        gameScreen({ on: () => up, full: true, leave: () => { left++; } });
        expect(gameNow()).toBeNull();
        up = true;
        gameNow()!.leave();
        expect(left).toBe(1);
        expect(gameNow()!.full).toBe(true);
        up = false;
    });
});

describe('the sound', () => {
    const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: SOUND_KEY, cancelable: true }));
    it('is one switch with the menu: off keeps how loud it was', () => {
        setAmbienceVolume(0.5);
        press();
        expect([ambience.on, ambience.volume, ambienceGain()]).toEqual([false, 0.5, 0]);
        press();
        expect([ambience.on, ambienceGain()]).toEqual([true, 0.25]);
    });
});
