// What bangolf, pool and shuffleboard have alike on the page: the card the server last sent (kept by
// games/cards.ts's rule), what we send and when we last did, the line under the bar, the press of X.
// A game gives its card's type and its own state, and gets the rest: `gameStore<PoolCard>()({ ... })`.
import { signal } from 'sigx';
import type { ClientMessage } from '@elmhood/protocol';
import { Cards } from './cards.ts';
import { iPlayIn, play } from './state.ts';

/** Where the games' messages go (net.ts sets it). */
export const gameWire = { send: (_m: ClientMessage) => {} };

const refusals: ((said: string) => void)[] = [];
/** The server said no: told in the game that sent something just before. */
export function onGameRefused(said: string) { for (const r of refusals) r(said); }

export const gameStore = <C extends { game: number; v: number }>() => <S extends object>(first: S) => {
    const state = signal({ ...first, note: '', noteUntil: 0 });
    const line = state as { note: string; noteUntil: number };
    const last = signal({ card: null as C | null });
    const cards = new Cards<C>(() => last.card as C | null, (c) => { (last as { card: C | null }).card = c; });
    let sent = -1e9;
    /** A line under the bar, for `s` seconds. */
    const note = (text: string, s = 2.6) => { line.note = text; line.noteUntil = performance.now() + s * 1000; };
    refusals.push((said) => { if (performance.now() - sent < 3000) note(said, 3); });
    return {
        state, last, cards, note,
        send: (m: ClientMessage) => { sent = performance.now(); gameWire.send(m); },
        onCard: (c: C) => { cards.on(c); },
        /** X, the gamepad's RB or a tap on the prompt */
        press: { pressed: false },
    };
};

/** A table's card while I play at it (null: I play at none). */
export const atMyTable = <C extends { game: number; over: boolean; seats: { id: number }[] }>(c: C | null): C | null =>
    (c && c.seats.some((s) => s.id === play.myId) && !c.over && iPlayIn(c.game) ? c : null);
