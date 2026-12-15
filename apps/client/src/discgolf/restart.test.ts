// A round that goes on after the game server has been replaced under it (a deploy): the new server
// counts its games and cards from the start, and the page is another connection.
import { beforeEach, describe, expect, it } from 'vitest';
import type { GolfCard } from '@elmhood/protocol';
import { play } from '../games/state.ts';
import type { Disc } from './flight.ts';
import { cardsOnWelcome } from '../games/cards.ts';
import { golf, onGolfCard } from './store.ts';
import { local } from './throw.ts';

const card = (v: number, id: number, o: Partial<GolfCard> = {}): GolfCard => ({
    game: 1048576, board: 'b', hole: 3, turn: id, players: [{ id, name: 'ann', strokes: [3, 4, 3, 1], x: 0, y: 0, z: 0, done: false, away: false }],
    flight: null, wind: null, over: false, winners: [], v, ...o,
});
const disc = {} as Disc;

beforeEach(() => { golf.card = null; golf.flying = false; local.disc = null; local.landedV = -1; play.myId = 7; });

describe('the round after the server was replaced', () => {
    it('takes the new server\'s card, though its number is lower', () => {
        onGolfCard(card(40, 7));
        play.myId = 2;
        cardsOnWelcome();
        onGolfCard(card(4, 2));
        expect(golf.card!.v).toBe(4);
        expect(golf.card!.turn).toBe(play.myId);
        // and only the first one: an old card that comes late is still left out
        onGolfCard(card(3, 2));
        expect(golf.card!.v).toBe(4);
    });

    it('gives back a disc that was in the air, or whose landing the server never heard of', () => {
        onGolfCard(card(40, 7));
        local.disc = disc; local.landedV = 40; golf.flying = true;
        play.myId = 2;
        cardsOnWelcome();
        onGolfCard(card(4, 2));
        expect(local.disc).toBe(null);
        expect(golf.flying).toBe(false);
    });

    it('lets a disc fly on that the server still has in the air', () => {
        onGolfCard(card(40, 7));
        local.disc = disc; golf.flying = true;
        play.myId = 2;
        cardsOnWelcome();
        onGolfCard(card(41, 2, { flight: { id: 2, disc: 'mid', style: 'bh', x: 0, y: 1, z: 0, vx: 9, vy: 2, vz: 0, tilt: 0, at: 1 } }));
        expect(local.disc).toBe(disc);
        expect(golf.flying).toBe(true);
    });
});
