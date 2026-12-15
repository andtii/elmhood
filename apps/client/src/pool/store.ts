// Pool's state on the page (section 49), shared by the layer (Pool.tsx), the HUD (PoolHud.tsx) and
// the player (Player.tsx): the card of the table I play at or stand by, the aim while I shoot,
// and the prompt. The server keeps the table (server/src/pool.velt): a shot goes out, a card comes back.
import { signal } from 'sigx';
import { POOL_BOT, type Board, type ClientMessage, type PoolCard, type PoolSeat } from '@elmhood/protocol';
import { Cards } from '../games/cards.ts';
import { iPlayIn, play } from '../games/state.ts';

/** The last card the server sent: my table's, or the one I stand by. */
export const poolCard = signal({ card: null as PoolCard | null });
/** Where messages go (net.ts sets `send`), and when the last went: an error just after is ours. */
export const poolWire = { send: (_m: ClientMessage) => {}, lastSent: 0 };
export function sendPool(m: ClientMessage) { poolWire.lastSent = performance.now(); poolWire.send(m); }
const cards = new Cards<PoolCard>(() => poolCard.card, (c) => { poolCard.card = c; });
export function onPoolCard(c: PoolCard) { cards.on(c); }
// a shot the server never got, or gave back: the cue may be taken again at once
cards.back = () => { pool.sentV = -1; };

/** The card of the table I play at (null: I play at none). */
export function myPoolCard(): PoolCard | null {
    const c = poolCard.card;
    return c && c.seats.some((s) => s.id === play.myId) && !c.over && iPlayIn(c.game) ? c : null;
}
/** Me on a card, and the other seat (a player or the computer). Cast by id, never by place. */
export const mySeat = (c: PoolCard): PoolSeat | null => c.seats.find((s) => s.id === play.myId) ?? null;
export const otherSeat = (c: PoolCard): PoolSeat | null => c.seats.find((s) => s.id !== play.myId) ?? null;
export const isBot = (s: PoolSeat | null) => !!s && s.id === POOL_BOT;

export const pool = signal({
    /** what X (or a tap) does here: '' nothing, 'aim' take the cue (my turn, by my table) */
    prompt: '' as '' | 'aim',
    /** the cue in hand: the camera over it, the player stands still, the keys are the game's */
    aiming: false,
    /** my turn at the table, from taking the cue until the other player's turn: the camera is the
     *  table's and the town's HUD stays away (aiming, or watching my balls and the computer's) */
    session: false,
    /** the top view while aiming (V), and placing the cue ball when it is in hand */
    top: false,
    /** the aim on the table (a unit direction), the pull 0..1, the tip: side and spin -1..1 */
    dx: 0, dy: 1, power: 0, side: 0, spin: 0,
    /** the power bar or Space is held */
    pulling: false,
    /** where I put the cue ball (in hand), on the table */
    cx: 0, cy: -0.5,
    /** the balls run (a shot being played on this page) */
    rolling: false,
    /** a line under the bar and when it goes */
    note: '',
    noteUntil: 0,
    /** my shot went out and its card hasn't come yet: the card's `v` then, and when (ms) */
    sentV: -1,
    sentAt: 0,
    /** the table I am at (its board), for the HUD */
    board: null as Board | null,
});

/** X, the gamepad's RB or a tap on the prompt. */
export const poolPress = { pressed: false };

/** The pool prompt is up (the chat's waits for it). */
export const poolPromptShown = () => !!pool.prompt || pool.session;

export function poolNote(text: string, s = 2.6) { pool.note = text; pool.noteUntil = performance.now() + s * 1000; }
