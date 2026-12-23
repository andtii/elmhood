// Basket's state on the page (section 59): the card of the hoop I play at or stand by, the shot
// being aimed, the prompt, the big word after a shot. As shuffleboard's (shuffle/store.ts).
import type { Board, BkCard } from '@elmhood/protocol';
import { gameStore } from '../games/gameStore.ts';
import { iPlayIn, play } from '../games/state.ts';
import { myTurn } from '../hud/xTurn.ts';

const store = gameStore<BkCard>()({
    prompt: '' as '' | 'shoot',
    /** the ball in hand: the camera behind me, the keys and the screen are the game's */
    aiming: false,
    /** my game at the hoop: from taking the ball until I put it down or the game ends */
    session: false,
    /** where I shoot from, how far off straight, the pull 0..1 */
    spot: 2, aim: 0, power: 0,
    pulling: false,
    /** a ball in the air (mine or another's) */
    flying: false, deciding: false, previousSpot: -1, previousPower: 0,
    sentV: -1, sentAt: 0,
    board: null as Board | null,
    /** the big word over the hoop after a shot ("SWISH!", "Trea!"), until when */
    word: '', wordUntil: 0, wordGood: true,
});
export const { state: bk, last: bkCard, press: bkPress, send: sendBk, onCard: onBkCard, note: bkNote } = store;
// a shot the server never got, or gave back: the ball may be taken again at once
store.cards.back = () => { bk.sentV = -1; };
/** The card of the game I play in (null: none). */
export const myBkCard = (): BkCard | null => {
    const c = bkCard.card;
    return c && c.players.some((p) => p.id === play.myId) && !c.over && iPlayIn(c.game) ? c : null;
};

export const bkPromptShown = () => myTurn('basket') || bk.session;

export const sendSetup = (action: 'mode' | 'level' | 'side', mode = 0, level = 0) => sendBk({ type: 'basket', action, spot: 0, aim: 0, power: 0, mode, level });
