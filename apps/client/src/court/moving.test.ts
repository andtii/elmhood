import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';
import '../net/net.ts';   // first: it and the sessions import each other
import { play } from '../games/state.ts';
import { BOARDS } from '../games/boards.ts';
import { touch } from '../touch/input.ts';
import { pingis, pingisFrame } from '../pingis/session.ts';
import { court, courtFrame } from './session.ts';
import { moving } from './moving.ts';

let axes = [0, 0];
beforeEach(() => { axes = [0, 0]; vi.stubGlobal('navigator', { getGamepads: () => [null, { axes, buttons: [] }] }); });
afterEach(() => { vi.unstubAllGlobals(); touch.moveX = touch.moveY = 0; play.games = []; play.myId = -1; });

describe('whether the player moves', () => {
    it('by a key that walks, the gamepad\'s stick or the touch stick', () => {
        expect(moving(new Set())).toBe(false);
        expect(moving(new Set(['Space']))).toBe(false);
        expect(moving(new Set(['Space', 'KeyA']))).toBe(true);
        axes[1] = 0.1;   // a stick at rest is never quite still
        expect(moving(new Set())).toBe(false);
        axes[1] = -1;
        expect(moving(new Set())).toBe(true);
        axes[1] = 0; touch.moveY = 0.5;
        expect(moving(new Set())).toBe(true);
    });
});

describe('the end screen goes when the gamepad\'s stick moves', () => {
    const left = (kind: GameInfo['kind'], frame: (now: number) => unknown) => {
        const board = BOARDS.find((b) => b.kind === kind)!;
        const now = performance.now();
        play.myId = 2;
        play.games = [{
            id: 1048577, kind, board: board.id, host: 1, hostName: 'ann', phase: 'playing',
            players: [1, 2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 6, away: [], sides: [0, 1],
        }];
        frame(now);
        play.games = [];
        frame(now + 16);
    };
    it('pingis', () => {
        left('pingis', pingisFrame);
        expect(pingis.result?.aborted).toBe(true);
        axes[0] = 1;
        pingisFrame(performance.now() + 33);
        expect(pingis.result).toBe(null);
    });
    it('football', () => {
        left('fotboll', (now) => courtFrame(1 / 60, now));
        expect(court.result?.aborted).toBe(true);
        axes[0] = 1;
        courtFrame(1 / 60, performance.now() + 33);
        expect(court.result).toBe(null);
    });
});
