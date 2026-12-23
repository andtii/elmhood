// What the server answers a press in a waiting room is told there: with every pitch in town taken, "Starta själv" did nothing one could see (#862).
import { afterEach, beforeEach, expect, it } from 'vitest';
import { render } from 'sigx';
import type { GameInfo } from '@elmhood/protocol';
import '../court/lobby.tsx';
import { sendGame } from '../net/net.ts';
import { closeLobby, GameLobby, openLobby } from './GameLobby.tsx';
import { carryOut } from './flow.ts';
import './hideLobby.tsx';
import { hub } from './hub.ts';
import { lobbyScreen } from './lobbyScreen.ts';
import { play } from './state.ts';

const FULL = 'Alla planer är upptagna just nu. Försök igen om en stund.';
const room: GameInfo = { id: 1, kind: 'fotboll', board: 'haganas-fotboll', host: 1, hostName: 'Alva', phase: 'lobby', players: [1], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: 0, seats: 7, away: [] };
const root = document.createElement('div'), drawn = () => new Promise((r) => setTimeout(r));
const note = () => root.querySelector('.gl-note')?.textContent ?? null;
beforeEach(() => { play.myId = 1; play.games = []; play.note = ''; hub.pending = null; document.body.append(root); render(<GameLobby />, root); });
afterEach(() => { closeLobby(); render(null, root); root.remove(); play.games = []; play.note = ''; });

it('shows the answer in the waiting room, and lets go of it at the next press and the next time', async () => {
    openLobby('fotboll');
    play.games = [room];
    await drawn();
    expect(root.querySelector('.gl-room')).not.toBeNull();
    expect(note()).toBeNull();
    play.note = FULL;
    await drawn();
    expect(note()).toBe(FULL);
    // pressed again: it goes until the server has answered this one, so one sees that the press was taken
    [...root.querySelectorAll('button')].find((b) => b.textContent === 'Starta själv')!.click();
    await drawn();
    expect(note()).toBeNull();
    play.note = FULL;
    closeLobby();
    openLobby('fotboll');
    await drawn();
    expect(note()).toBeNull();
});

it('keeps it for the room when "Spela mot datorn" ends there', () => {
    openLobby('fotboll');
    hub.pending = { action: 'play', kind: 'fotboll', board: room.board, goal: null, began: performance.now(), jumped: 0, there: 0, sent: performance.now() };
    play.games = [room];
    play.note = FULL;
    carryOut(() => {});
    expect([hub.pending, play.note]).toEqual([null, FULL]);
});

it('a game\'s message clears the last answer, a find in kurragömma does not', () => {
    play.note = FULL;
    sendGame('found', 1, 2);
    expect(play.note).toBe(FULL);
    sendGame('start');
    expect(play.note).toBe('');
});

it('gives the screen to the game when it begins: kurragömma while the seeker counts, or nobody runs to hide', async () => {
    const tick = () => new Promise((r) => setTimeout(r, 250));
    openLobby('fotboll');
    play.games = [{ ...room, phase: 'counting' }];                                         // the 3 s before a match
    await tick();
    expect(lobbyScreen.open).toBe(true);
    openLobby('kurragomma');
    play.games = [{ ...room, kind: 'kurragomma', board: '', players: [1, 2] }];
    await tick();
    expect(lobbyScreen.open).toBe(true);
    play.games = [{ ...play.games[0]!, phase: 'counting', seeker: 2 }];
    await tick();
    expect(lobbyScreen.open).toBe(false);
});
