// "Lämna" in every game (leaveRules.ts): alone or against the computer it ends at once; with other
// people in it the question shows once, in the middle of the screen, away from the button just
// pressed, so a double tap can't answer it.
import { component, signal } from 'sigx';
import { sendGame } from '../net/net.ts';
import { againAt, askText, asksFirst } from './leaveRules.ts';
import { myGame, play, setAside } from './state.ts';
import './leave.css';

/** The question on screen: for which game, and what leaving does. */
const asking = signal({ game: -1 });
let go: () => void = () => {};

/** Out of my game: gone for me at once, its result too. */
export function quitGame() {
    const g = myGame();
    if (!g) return;
    setAside(g.id);
    if (g.phase !== 'over') sendGame('leave');
}

/** A "Lämna" was pressed: ask if others play, else leave (`then`: how this game does it). */
export function pressLeave(then: () => void = () => sendGame('leave')) {
    const g = myGame();
    if (asksFirst(g, play.myId)) { go = then; asking.game = g!.id; document.exitPointerLock?.(); } else then();
}

/** "Ny frame" / "Nytt parti" at table `board`, after game `last` there (`mode`: bangolf's course). */
export function playAgain(board: string, last: number, mode?: number) {
    const a = againAt(play.games, board, play.myId);
    setAside(last);
    play.note = '';
    if (a.action === 'join') sendGame('join', a.game); else sendGame('play', undefined, mode, board);
}

// Esc answers "play on". Listening from the start, so before the games' own Esc (they put the cue
// down, close the lobby...).
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (asking.game < 0 || e.code !== 'Escape' || myGame()?.id !== asking.game) return;
    e.preventDefault(); e.stopImmediatePropagation();
    asking.game = -1;
}, true);

export const LeaveAsk = component(() => {
    return () => {
        const g = myGame();
        if (!g || g.id !== asking.game || g.phase === 'over') return null;
        return (
            <div class="lv-ask" data-hud-free role="dialog" aria-label={askText(g.kind)} onPointerDown={(e: Event) => e.stopPropagation()}>
                <b>{askText(g.kind)}</b>
                <div>
                    <button class="lk-btn" onClick={() => { asking.game = -1; }}>Spela vidare</button>
                    <button class="lk-btn lk-ghost" onClick={() => { asking.game = -1; go(); }}>Lämna</button>
                </div>
            </div>
        );
    };
});
