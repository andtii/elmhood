// Two pages play badminton and one of them goes away (a hidden tab, a phone asleep): the match goes
// on at the other, with the computer in the missing one's place (server/src/court.velt hands it over).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClientMessage, GameInfo } from '@elmhood/protocol';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { encodeFrame, encodePad } from './frame.ts';
import { bad, badFrame, badWire } from './session.ts';
import { newGame, type Game } from './sim.ts';

const board = BOARDS.find((b) => b.kind === 'badminton')!;
/** The clock seeds the new host's game: always the same one here. */
const SEED = 1_800_000_000_000;
let id = 1048577, t = 0, sent: ClientMessage[] = [];
const game = (host: number) => {
    play.games = [{
        id, kind: 'badminton', board: board.id, host, hostName: 'ann', phase: 'playing', players: [1, 2],
        seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 0, away: [], sides: [],
    } satisfies GameInfo];
};
const run = (seconds: number, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { t += 1000 / 60; each(); badFrame(1 / 60, t); } };
const frames = () => sent.filter((m) => m.type === 'court' && m.action === 'frame').length;
const pads = () => sent.filter((m) => m.type === 'court' && m.action === 'pad').length;
const from = (who: number, action: 'frame' | 'pad' | 'end', data: string) => badWire.onMsg({ type: 'court', game: id, from: who, action, data });
/** The other page's game, at 3-2 in a pause. */
const theirs = (): Game => Object.assign(newGame([true, true], 5), { score: [3, 2], phase: 'point', wait: 1 });

beforeEach(() => { id++; t = 1000; sent = []; sessionStorage.clear(); vi.spyOn(performance, 'now').mockImplementation(() => t); vi.spyOn(Date, 'now').mockImplementation(() => SEED + t); badWire.send = (m) => { sent.push(m); }; });
afterEach(() => { play.games = []; run(10); play.myId = -1; vi.restoreAllMocks(); });

describe('a match whose other page goes away', () => {
    it('the one who takes over goes on from the last frame, and the computer plays for the other', () => {
        play.myId = 2; game(1);
        run(0.1);
        from(1, 'frame', encodeFrame(theirs(), []));
        run(0.5);
        expect(frames()).toBe(0);
        game(2);
        const where = new Set<number>();
        run(20, () => { const v = badFrame(0, t); if (v) where.add(Math.round(v.frame.p[0]!.x * 10) * 1000 + Math.round(v.frame.p[0]!.y * 10)); });
        expect(frames()).toBeGreaterThan(50);
        expect(bad.seat).toBe(1);
        expect(bad.score[0] + bad.score[1]).toBeGreaterThanOrEqual(5);
        expect(where.size).toBeGreaterThan(1);   // their player runs, though no pad comes
    });

    it('the one who comes back plays on as the other, with the score as it is now', () => {
        play.myId = 1; game(1);
        run(1, () => from(2, 'pad', encodePad({ mx: 0, my: 0, a: false, b: false })));
        expect(frames()).toBeGreaterThan(5);
        // hidden: no frames are drawn here, but the messages come
        game(2);
        from(2, 'frame', encodeFrame(theirs(), []));
        sent = []; t += 10000;
        from(2, 'frame', encodeFrame(theirs(), []));
        run(1);
        expect(frames()).toBe(0);
        expect(pads()).toBeGreaterThan(0);
        expect([...bad.score]).toEqual([3, 2]);
        from(2, 'end', '7,2');
        expect(bad.result).toMatchObject({ score: [7, 2], seat: 0, aborted: false });
    });

    it('the host lets the computer play for a player whose pad has stopped', () => {
        play.myId = 1; game(1);
        // they held a key down when they went away: it isn't held for good
        from(2, 'pad', encodePad({ mx: 0, my: 1, a: false, b: false }));
        run(8);
        const y = badFrame(0, t)!.frame.p[1]!.y;
        expect(Math.abs(y)).toBeLessThan(2.4);
    });
});
