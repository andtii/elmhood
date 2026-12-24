import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { GameInfo } from '@elmhood/protocol';

const said: string[] = [];
vi.mock('../hud/say.ts', () => ({ say: (t: string) => { said.push(t); } }));
import { gamesOnClose, onWelcome, play, putAway, setAside, setGames } from './state.ts';

const game = (o: Partial<GameInfo> = {}): GameInfo => ({ id: 5, kind: 'bowling', board: 'b', host: 1, hostName: 'Ann', phase: 'playing', players: [1, 2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: 2, seats: 2, away: [], ...o });
const GONE = 'Du kom inte tillbaka i tid, spelet går vidare', OVER = 'Spelet tog slut medan du var borta';
const close = () => { gamesOnClose(); setGames([]); };
const back = (id: number, games: GameInfo[]) => { play.myId = id; onWelcome(); setGames(games); };
const later = (games: GameInfo[]) => { vi.advanceTimersByTime(6000); setGames(games); };

beforeEach(() => { vi.useFakeTimers(); said.length = 0; putAway.games = []; play.myId = 1; setGames([game()]); });
afterEach(() => { gamesOnClose(); play.myId = 99; onWelcome(); setGames([game({ players: [99] })]); vi.useRealTimers(); });

it('the seat was given up and the others play on: said once', () => {
    close(); back(8, [game({ players: [2] })]);
    expect(said).toEqual([]);
    later([game({ players: [2] })]); later([game({ players: [2] })]);
    expect(said).toEqual([GONE]);
});
it('the game ended meanwhile, or the server that had it is gone', () => {
    close(); back(8, []); later([]);
    close(); play.myId = 1; back(1, [game()]); close(); back(9, [game({ players: [2], phase: 'over' })]); later([game({ players: [2], phase: 'over' })]);
    expect(said).toEqual([OVER, OVER]);
});
it('back in the seat, also when the new server gets its games a moment later', () => {
    close(); back(8, []);
    vi.advanceTimersByTime(3000); setGames([game({ players: [8, 2] })]); later([]);
    expect(said).toEqual([]);
});
it('nothing while the line is away again, and nothing to one who had left', () => {
    close(); back(8, []); close(); later([]);
    expect(said).toEqual([]);
    back(9, [game({ players: [9, 2] })]); setAside(5); close(); back(10, []); later([]);
    expect(said).toEqual([]);
});
