// Shuffleboard's state on the page (section 51): the card of the table I play at or stand by, the
// throw being aimed, the prompt. As pool's (pool/store.ts).
import { signal } from 'sigx';
import type { Board, ClientMessage, ShufCard } from '@elmhood/protocol';
import { Cards } from '../games/cards.ts';
import { iPlayIn, play } from '../games/state.ts';

export const shufCard = signal({ card: null as ShufCard | null });
export const shufWire = { send: (_m: ClientMessage) => {}, lastSent: 0 };
export function sendShuf(m: ClientMessage) { shufWire.lastSent = performance.now(); shufWire.send(m); }
const cards = new Cards<ShufCard>(() => shufCard.card, (c) => { shufCard.card = c; });
export function onShufCard(c: ShufCard) { cards.on(c); }
// a throw the server never got, or gave back: a puck may be taken again at once
cards.back = () => { shuf.sentV = -1; };

/** The card of the table I play at (null: none). */
export function myShufCard(): ShufCard | null {
    const c = shufCard.card;
    return c && c.seats.some((s) => s.id === play.myId) && !c.over && iPlayIn(c.game) ? c : null;
}

export const shuf = signal({
    prompt: '' as '' | 'aim',
    /** the puck in hand: the camera at my end, the keys are the game's */
    aiming: false,
    /** my turn at the table: from taking a puck until the other side's turn */
    session: false,
    /** where across the end it is let go, the aim (a unit direction), the pull 0..1 */
    x: 0, dx: 0, dy: 1, power: 0,
    pulling: false,
    rolling: false,
    sentV: -1, sentAt: 0,
    note: '', noteUntil: 0,
    board: null as Board | null,
});

export const shufPress = { pressed: false };
export const shufPromptShown = () => !!shuf.prompt || shuf.session;
export function shufNote(text: string, s = 2.6) { shuf.note = text; shuf.noteUntil = performance.now() + s * 1000; }
