// Which game is on for this page, how one leaves it, and whether it has the whole screen: what the
// bar with leave, mic, sound and menu (GameBar.tsx) goes by. A game at a board or a game of
// kurragömma is on by itself, from the countdown until its end: a new one needs nothing here. A game
// says something only when leaving it does more than leaving, or when it has a screen of its own.
import type { GameInfo, GameKind } from '@elmhood/protocol';
import { quitGame } from './Leave.tsx';
import { myGame } from './state.ts';

export type GameScreen = {
    /** the game it is about; none: something that isn't one of the server's games */
    kind?: GameKind;
    /** whether its own screen is up (also after the last ball, while its result shows) */
    on?: () => boolean;
    /** that screen has everything: of the HUD only the bar, a panel and what is marked `data-game` show */
    full?: boolean;
    /** out of it, once a yes is given (default: out of the game, no more) */
    leave?: () => void;
};

const screens: GameScreen[] = [];
/** Say what is special about a game's screen, once, where its HUD is. */
export function gameScreen(s: GameScreen) { screens.push(s); }

// The games moved over to the bar so far (#1267): the others still draw their own way out, and follow
// in the next pull request, which takes this list away.
const MOVED: GameKind[] = ['pool', 'fotboll', 'innebandy', 'hockey', 'discgolf'];

/** A game of the server's is being played: from the countdown until it is over. */
export const isOn = (g: GameInfo | null): boolean => !!g && g.phase !== 'lobby' && g.phase !== 'over';

/** The game on this page now, or null: how to leave it, and whether it has the whole screen. */
export function gameNow(g = myGame()): { leave: () => void; full: boolean } | null {
    const up = screens.find((s) => s.on?.());
    if (up) return { leave: up.leave ?? quitGame, full: !!up.full };
    if (!isOn(g) || !MOVED.includes(g!.kind)) return null;
    return { leave: screens.find((s) => s.kind === g!.kind)?.leave ?? quitGame, full: false };
}
