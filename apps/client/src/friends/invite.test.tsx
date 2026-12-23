// A friend's invitation to a game: "Gå med" was only noted down, and nothing carried it out where no lobby was open; and an
// invitation the server refused was still said to be sent.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'sigx';
import type { GameInfo } from '@elmhood/protocol';
import '../discgolf/lobby.tsx';
import { travel } from '../state.ts';
import { BOARDS } from '../games/boards.ts';
import { closeLobby, GameLobby } from '../games/GameLobby.tsx';
import { hub } from '../games/hub.ts';
import { joinGroup } from '../games/Hub.tsx';
import { lobbyScreen } from '../games/lobbyScreen.ts';
import { play } from '../games/state.ts';
import { friends, invite, onInviteError } from './store.ts';

const board = { id: 'b', kind: 'discgolf', name: 'Discgolf', x: 500, z: 600 } as (typeof BOARDS)[number];
const game: GameInfo = { id: 5, kind: 'discgolf', board: 'b', host: 2, hostName: 'Alva', phase: 'lobby', players: [2], seeker: -1, found: [], left: 0, winner: '', ready: [], hole: 0, seats: 3, away: [] };
const root = document.createElement('div');
beforeEach(() => { BOARDS.push(board); play.myId = 1; play.games = [game]; play.note = ''; hub.pending = null; hub.note = ''; travel.target = null; document.body.append(root); render(<GameLobby />, root); });
afterEach(() => { closeLobby(); render(null, root); root.remove(); BOARDS.splice(BOARDS.indexOf(board), 1); play.games = []; travel.target = null; vi.restoreAllMocks(); });

it('"Gå med" on an invitation, with no lobby open, takes one there', async () => {
    expect(lobbyScreen.open).toBe(false);
    joinGroup(game);
    expect([lobbyScreen.open, lobbyScreen.kind, hub.pending?.game]).toEqual([true, 'discgolf', 5]);
    await vi.waitFor(() => expect(travel.target).not.toBeNull());
});
it('in a game of one\'s own it says so', () => {
    play.games = [game, { ...game, id: 6, host: 1, players: [1] }];
    joinGroup(game);
    expect(hub.pending).toBeNull();
    expect(hub.note).toMatch(/redan med i ett spel/);
});
it('an invitation the server refuses isn\'t said to be sent, and can be sent again; other errors are not about it', () => {
    lobbyScreen.open = true;
    lobbyScreen.invited = ['p_x', 'p_y'];
    invite('p_y', game);
    onInviteError('moved too fast', 'Du rörde dig för fort.');
    expect(friends.note).toBe('Inbjudan skickad.');
    onInviteError('not online', 'Hen är inte inne just nu.');
    expect([friends.note, hub.note, [...lobbyScreen.invited]]).toEqual(['Hen är inte inne just nu.', 'Hen är inte inne just nu.', ['p_x']]);
});
