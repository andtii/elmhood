// Shuffleboard's state on the page (section 51): the card of the table I play at or stand by, the
// throw being aimed, the prompt. As pool's (pool/store.ts).
import { SHUF_BOT, type Board, type ShufCard } from '@elmhood/protocol';
import { atMyTable, gameStore } from '../games/gameStore.ts';
import { myTurn } from '../hud/xTurn.ts';

const store = gameStore<ShufCard>()({
    prompt: '' as '' | 'aim',
    /** the puck in hand: the camera at my end, the keys are the game's */
    aiming: false,
    /** at the table for both sides' throws */
    session: false,
    /** where across the end it is let go, the aim (a unit direction), the pull 0..1 */
    x: 0, dx: 0, dy: 1, power: 0,
    pulling: false,
    rolling: false,
    sentV: -1, sentAt: 0,
    board: null as Board | null,
});
export const { state: shuf, last: shufCard, press: shufPress, send: sendShuf, onCard: onShufCard, note: shufNote } = store;
// a throw the server never got, or gave back: a puck may be taken again at once
store.cards.back = () => { shuf.sentV = -1; };
/** The card of the table I play at (null: none). */
export const myShufCard = () => atMyTable(shufCard.card);

export const shufPromptShown = () => myTurn('shuffle') || shuf.session;

export const canChooseLevel = (c: ShufCard | null) =>
    !!c && !c.over && c.round === 1 && !c.shot && !c.thrown[0] && !c.thrown[1] &&
    c.seats.filter(s => s.id !== SHUF_BOT).length === 1;
export const setLevel = (level: number) => sendShuf({ type: 'shuffle', action: 'level', x: 0, dx: 0, dy: 1, power: 0, level });
