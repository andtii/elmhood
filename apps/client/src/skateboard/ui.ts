// What the HUD shows of boards: the prompt (zone E), the picker by the rack, the trick and combo
// banner (zone B), the balance on a rail. Written by the riding (skater.ts), five times a second
// or when something happens.
import { signal } from 'sigx';
import type { BoardKind } from './kinds.ts';

/** X does: open the picker at a rack, take a loose board, ride the one carried, put it back in the
 *  rack, step off and carry it. R (`alt`): put the carried one down here. */
export type BoardPrompt = '' | 'pick' | 'take' | 'ride' | 'back' | 'off';

export const boardUi = signal({
    prompt: '' as BoardPrompt,
    alt: false,
    /** boards of each kind in the rack near, and which kinds the rack has */
    school: false, timed: false, seconds: 0, runPoints: 0, runBest: 0, marks: 0,
    gap: false, long: false, runCombo: 0, newBest: false, resultUntil: 0,
    choices: [] as number[],
    selected: 'skate' as BoardKind, design: 0,
    kinds: [] as BoardKind[],
    riding: false,
    carrying: false,
    kind: 'skate' as BoardKind,
    /** the latest trick's name and when (performance.now), the combo so far, its worth when it ended */
    spot: '', spotUntil: 0,
    trick: '', trickAt: 0, combo: '', total: 0, totalAt: 0, best: 0, record: false,
    /** on a rail: the balance -1..1 */
    move: '', points: 0, mult: 0, special: 0, stance: '', airborne: false, revert: false,
    grinding: false, balance: 0,
    /** fell off: when */
    bailAt: 0,
});

/** Presses from the HUD, taken by the player's next frame. */
export const boardPress = { replay: false, timed: false, pressed: false, alt: false, pick: '' as '' | BoardKind, trick: false, hold: false, pressedHold: false };
