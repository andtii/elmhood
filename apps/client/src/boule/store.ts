// Boule's state on the page (section 62): the card of the court I play at or stand by, the throw
// being aimed (direction, power, loft, skruv), what the camera does. As shuffleboard's (shuffle/store.ts).
import type { Board, BouleCard } from '@elmhood/protocol';
import { atMyTable, gameStore } from '../games/gameStore.ts';
import { myTurn } from '../hud/xTurn.ts';

const store = gameStore<BouleCard>()({
    /** I play a game at a court and stand near it: the court has the camera and the screen */
    on: false,
    measure: false,
    /** my throw: from the balls lying still until it leaves the hand */
    aiming: false,
    /** stepped aside from the court while the game goes on (X brings me back) */
    away: false,
    /** the aim, radians off straight down the court (+: towards +x, to the left seen from the ring) */
    aim: 0,
    /** how far 0..1, the loft 0..1 (0 rolls, 1 a high lob), skruv -1..1 (+: bends towards +x) */
    power: 0.5, loft: 0.5, spin: 0,
    /** the meter runs (Space or the mouse held, or the bar pulled) */
    pulling: false,
    /** a throw is being played out on the court */
    rolling: false,
    /** what the camera does: behind the circle, following a ball, over the jack */
    view: 'aim' as 'aim' | 'fly' | 'look',
    sentV: -1, sentAt: 0,
    board: null as Board | null,
});
export const { state: boule, last: bouleCard, press: boulePress, send: sendBoule, onCard: onBouleCard, note: bouleNote } = store;
// a throw the server never got, or gave back: it may be thrown again at once
store.cards.back = () => { boule.sentV = -1; };
/** The card of the court I play at (null: none). */
export const myBouleCard = () => atMyTable(bouleCard.card);

/** The court has the bottom of the screen: I play there, or may go back to it. */
export const boulePromptShown = () => boule.on || myTurn('boule');
