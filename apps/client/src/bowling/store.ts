// Bowling's state on the page (section 59): the card of the lane I bowl at or stand by, the ball I
// picked at the rack, the throw being aimed, the prompts. As shuffleboard's (shuffle/store.ts).
import { BOWL_STEP_MS, type Board, type BowlCard, type BowlSeat } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { atMyTable, gameStore } from '../games/gameStore.ts';
import { myTurn } from '../hud/xTurn.ts';

const store = gameStore<BowlCard>()({
    /** by my lane on my turn ('roll'), by the ball rack ('rack') */
    prompt: '' as '' | 'roll' | 'rack',
    /** the ball in hand: the camera on the approach, the keys are the game's */
    aiming: false,
    /** my turn at the lane: from taking the ball until putting it down */
    session: false,
    /** the ball picker is open (at the rack, or at the lane without a ball) */
    picking: false,
    /** the ball I picked (lb, 0: none yet); the bumpers up */
    weight: 0, bumpers: false,
    /** where across the approach it is let go, where on the pins it is aimed (lane metres), the spin -1..1, the pull 0..1 */
    x: 0, aimX: 0, spin: 0, power: 0,
    pulling: false, short: false,
    rolling: false,
    /** the last ball is still on its way or its pins still falling: the sheet doesn't tell its count yet */
    hiding: false,
    sentV: -1, sentAt: 0,
    board: null as Board | null,
    /** the last ball's mark, shown big a moment ('strike', 'spare', …) */
    big: '', bigUntil: 0,
});
export const { state: bowl, last: bowlCard, press: bowlPress, send: sendBowl, onCard: onBowlCard, note: bowlNote } = store;
// a throw the server never got, or gave back: the ball may be taken again at once
store.cards.back = () => { bowl.sentV = -1; };
/** The card of the lane I bowl at (null: none). */
export const myBowlCard = () => atMyTable(bowlCard.card);

export const bowlPromptShown = () => myTurn('bowling') || bowl.session || bowl.picking;

/** how long the pins lie as they fell before the rack is shown as the card has it */
export const BOWL_HOLD_MS = 900;
/** The rolls a seat's sheet shows: the ball under way (and its pins still falling) isn't counted until it has stopped. */
export function shownRolls(c: BowlCard, s: BowlSeat): number[] {
    const sh = c.shot;
    const going = !!sh && sh.by === s.id && (bowl.hiding || serverNow() - sh.at < sh.steps * BOWL_STEP_MS + BOWL_HOLD_MS);
    return going ? s.rolls.slice(0, -1) : s.rolls;
}
