// Whether the prompt at the bottom of the screen (zone E) is free, for the features that offer something there.
import { signal } from 'sigx';
import { boardHere, joinable } from '../games/Lekar.tsx';
import { golfRoundActive } from '../discgolf/store.ts';
import { miniPromptShown } from '../minigolf/store.ts';
import { poolPromptShown } from '../pool/store.ts';
import { shufPromptShown } from '../shuffle/store.ts';
import { bkPromptShown } from '../basket/store.ts';
import { bowlPromptShown } from '../bowling/store.ts';
import { boulePromptShown } from '../boule/store.ts';
import { arcadePromptShown } from '../arcade/store.ts';
import { hallUi } from '../hall/notes.ts';
import { emotes } from '../emotes/state.ts';
import { searchUi } from '../search/Search.tsx';
import { hub } from '../games/hub.ts';
import { lobbyScreen } from '../games/lobbyScreen.ts';
import { afterShown, lateShown } from '../games/Hub.tsx';
import { eventsUi } from '../events/store.ts';
import { historyUi } from '../hall/historyUi.ts';
import { mapState } from '../map/store.ts';
import { advPromptShown } from '../adventure/store.ts';

/** What is up besides Liatorp Adventures' prompt and the idea wall's standing line in its room. */
const takenBesideBoard = () => !!joinable() || !!boardHere() || golfRoundActive() || miniPromptShown() || poolPromptShown() || shufPromptShown() || bkPromptShown() || bowlPromptShown() || boulePromptShown() || arcadePromptShown() || eventsUi.near || eventsUi.open || historyUi.near || historyUi.open || !!historyUi.card || !!hallUi.moving || hallUi.writing
    || mapState.open || emotes.open || searchUi.isOpen() || hub.open || lobbyScreen.open || afterShown() || lateShown();

/** Another prompt than Liatorp Adventures', or something that covers the place, is up. */
export const promptTakenByOthers = () => takenBesideBoard() || !!hallUi.board;

/** Another prompt, or something that covers the place, is up. */
export const promptTaken = () => promptTakenByOthers() || advPromptShown();

/** Four times a second whether a feature's prompt may show (what else is up isn't all reactive): read `.free` where it is drawn.
 *  `of`: 'adventure' for Liatorp Adventures' own prompts, which every other gives way to; 'seat' for sitting down, which has
 *  its place above the idea wall's line: that one stands all over its room. */
export function promptFree(ctx: { onUnmounted(fn: () => void): void }, of: '' | 'adventure' | 'seat' = '') {
    const ui = signal({ free: true });
    const taken = of === 'adventure' ? promptTakenByOthers : of === 'seat' ? () => takenBesideBoard() || advPromptShown() : promptTaken;
    const timer = window.setInterval(() => { const f = !taken(); if (f !== ui.free) ui.free = f; }, 250);
    ctx.onUnmounted(() => clearInterval(timer));
    return ui;
}
