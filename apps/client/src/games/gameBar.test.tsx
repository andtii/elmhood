// Every game has the bar with its way out, and the sound switch is one with the menu's (#1267).
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'sigx';
import { type GameInfo, type GameKind } from '@elmhood/protocol';
import { ambience, ambienceGain, setAmbienceVolume } from '../ambience/store.ts';
import { GameBar, SOUND_KEY } from './GameBar.tsx';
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

/** Every game there is: a new kind doesn't compile until it is here, and then has to have the bar. */
const KINDS: Record<GameKind, true> = { kurragomma: true, discgolf: true, minigolf: true, innebandy: true, fotboll: true, hockey: true, badminton: true, pool: true, shuffleboard: true, pingis: true, basket: true, basketmatch: true, bowling: true, boule: true };

describe('every game', () => {
    it('has the bar, with leave, mic, sound and menu', async () => {
        const root = document.createElement('div');
        document.body.append(root);
        render(<GameBar />, root);
        for (const kind of Object.keys(KINDS) as GameKind[]) {
            play.games = [game({ kind })];
            await new Promise((r) => setTimeout(r));
            const has = ['.gb-leave', '.gb-mic', '.gb-sound', '.gb-menu'].filter((q) => root.querySelector(q));
            expect([kind, ...has]).toEqual([kind, '.gb-leave', '.gb-mic', '.gb-sound', '.gb-menu']);
            play.games = [];
            await new Promise((r) => setTimeout(r));
            expect(root.querySelector('.game-bar')).toBeNull();
        }
        render(null, root);
        root.remove();
    });

    it('draws no way out, mic or sound switch of its own', () => {
        const files = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
        // who may: the bar, the question, a lobby and Alla spel (a game one is in, seen from outside it)
        const may = ['./GameBar.tsx', './Leave.tsx', './GameLobby.tsx', './Hub.tsx'];
        const own: string[] = [];
        for (const [file, text] of Object.entries(files)) {
            if (may.includes(file) || /\.test\.tsx?$/.test(file)) continue;
            if (/\bpressLeave\(/.test(text)) own.push(`${file}: pressLeave`);
            // the games' own folders: every one that says something of its screen, and Lekar
            if (/\bgameScreen\(/.test(text) && /<button[^>]*>\s*(Lämna|Avsluta)|\btoggleMic\(|\bsetAmbienceOn\(/.test(text)) own.push(`${file}: a button of its own`);
        }
        expect(own).toEqual([]);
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
