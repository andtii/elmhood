import { expect, it } from 'vitest';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { bad, badFrame, badWire, closeBadResult } from './session.ts';

it('keeps sending newer pads when the opponent goes away and starts over on our own return', () => {
    const board = BOARDS.find(b => b.kind === 'badminton')!;
    play.myId = 1;
    play.games = [{
        id: 21, kind: 'badminton', board: board.id, host: 1, hostName: 'ann', phase: 'playing', players: [1, 2],
        seeker: -1, found: [], left: 0, winner: '', ready: [], hole: -1, seats: 0, away: [], sides: [],
    }];
    const sent: number[] = [];
    badWire.send = m => { if (m.type === 'match' && m.act === 'pad') sent.push(m.n!); };
    const seats = (here: boolean[]) => badWire.onMsg({ type: 'match', act: 'seats', game: 21, d: '', kind: 'badminton', who: [1, 2], here });
    seats([true, true]);
    badFrame(0);
    expect(bad.two).toBe(true);
    seats([true, false]);
    badFrame(1100);
    expect(bad.two).toBe(false);
    seats([false, false]);
    seats([true, true]);
    badFrame(1200);
    expect(sent).toEqual([1, 2, 1]);
    badWire.onMsg({ type: 'match', act: 'end', game: 21, d: '7,4' });
    expect(bad.result?.score).toEqual([7, 4]);
    play.games = [];
    closeBadResult();
    badFrame(1300);
    play.myId = -1;
});
