// Whose X is (the gamepad's RB, or a tap on the prompt): many things offer something on that one key, and where two of
// them are within reach this list says which. Both the key (player/Player.tsx) and every prompt read it, so what the
// button says is what happens (pure but for the signal, tested).
import { signal } from 'sigx';

/** What X can be, the first within reach before the rest. A new prompt with X goes in here, and its prompt shows while `myTurn`.
 *  What one can only do right here comes before what is as near in another way: a bicycle or a board before the portals, which one
 *  can walk into; a board under the arm (`carried`), which is there wherever one goes, after what one has come up to. */
export const X_ORDER = [
    'train', 'vehicle', 'ski',
    'arcade', 'minigolf', 'pool', 'shuffle', 'basket', 'bowling', 'boule',
    'glide', 'linbana', 'board', 'bike', 'taxi', 'flyg', 'fjall', 'bmx', 'strand', 'carried',
    'tramp', 'konsert', 'graffiti', 'tame', 'fiske', 'utegym', 'grill',
] as const;
export type XWhat = (typeof X_ORDER)[number];
/** Those that a seat is offered beside, over their prompt ("Sätt dig" is Z, not X); by the others one doesn't sit down. */
const SEAT_TOO: readonly XWhat[] = ['ski', 'linbana', 'taxi', 'flyg', 'fjall', 'bmx', 'strand', 'konsert', 'graffiti', 'tame', 'grill'];
export const seatBeside = (what: XWhat | '') => !what || SEAT_TOO.includes(what);
/** For each of them: whether it is offered here, and what X does then. */
export type XWays<B> = Record<XWhat, { here: () => unknown; press: (b: B) => void }>;

/** The first of those offered here; '' when none is. */
export function whose(ways: Record<XWhat, { here: () => unknown }>): XWhat | '' {
    for (const what of X_ORDER) if (ways[what].here()) return what;
    return '';
}

/** Whose it is now, settled by the player every frame, before the keys are read. */
export const xTurn = signal({ what: '' as XWhat | '' });
export const myTurn = (what: XWhat) => xTurn.what === what;
export function setTurn(what: XWhat | '') { if (xTurn.what !== what) xTurn.what = what; }
/** A tapped prompt's own thing, whatever else X could be: done by the player's next frame. */
export const xTap = { what: '' as XWhat | '' };
export const tapX = (what: XWhat) => () => { xTap.what = what; };
