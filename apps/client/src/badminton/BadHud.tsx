// Badminton's HUD (AGENTS.md section 46): the score at the top with who serves, the words of a
// point, how to play, the touch buttons, the end screen. It uses the court games' look (court.css)
// and their `court-play` body class, which hides the town's HUD but the menu.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { sendGame } from '../net/net.ts';
import { KITS } from '../court/Court.tsx';
import { bad, badTouch, closeBadResult } from './session.ts';
import '../court/court.css';

const stop = (e: Event) => e.stopPropagation();
const hold = (k: keyof typeof badTouch) => ({
    onPointerDown: (e: Event) => { e.stopPropagation(); e.preventDefault(); badTouch[k] = true; },
    onPointerUp: () => { badTouch[k] = false; },
    onPointerCancel: () => { badTouch[k] = false; },
    onPointerLeave: () => { badTouch[k] = false; },
});
const who = (s: number, seat: number, two: boolean) => (s === seat ? 'Du' : two ? 'Motståndaren' : 'Datorn');

export const BadHud = component(() => {
    let was = false;
    return () => {
        const c = bad;
        const on = c.on && !c.result;
        if (on !== was) { was = on; document.body.classList.toggle('court-play', on); }
        if (!c.on && !c.result) return <></>;
        const r = c.result;
        if (r) {
            const mine = r.score[r.seat]!, theirs = r.score[1 - r.seat]!;
            const word = r.aborted ? 'Matchen avbröts' : mine > theirs ? 'Du vann!' : r.two ? 'Motståndaren vann' : 'Datorn vann';
            return (
                <div class="ct-end" onPointerDown={stop}>
                    <div class="ct-end-head">{!r.aborted && mine > theirs ? '🏆 ' : ''}{word}</div>
                    <div class="ct-end-score">
                        <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{who(0, r.seat, r.two)}</span>
                        <b>{r.score[0]} – {r.score[1]}</b>
                        <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{who(1, r.seat, r.two)}</span>
                    </div>
                    <p>Tack för matchen! Spela igen vid tavlan utanför hallen.</p>
                    <button class="ct-btn" onClick={closeBadResult}>Stäng</button>
                </div>
            );
        }
        const serving = c.phase === 'serve' && c.server === c.seat;
        return (
            <>
                <div class="ct-bar" onPointerDown={stop}>
                    <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{c.server === 0 ? '🏸 ' : ''}{who(0, c.seat, c.two)}</span>
                    <b class="ct-score">{c.score[0]}</b>
                    <span class="ct-clock">till 11</span>
                    <b class="ct-score">{c.score[1]}</b>
                    <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{who(1, c.seat, c.two)}{c.server === 1 ? ' 🏸' : ''}</span>
                    <button class="ct-quit" onClick={() => sendGame('leave')}>Lämna</button>
                </div>
                {(c.banner || serving) && <div class="ct-banner" style={{ color: '#F6EFE4' }}>{c.banner || 'Din serve'}</div>}
                {!TOUCH && (
                    <div class="ct-help" onPointerDown={stop}>
                        <span><kbd>WASD</kbd> spring</span>
                        <span><kbd>Mellanslag</kbd> slå hårt {serving ? '(hög serve)' : '(clear, smash)'}</span>
                        <span><kbd>E</kbd> slå mjukt {serving ? '(kort serve)' : '(stoppboll, nät)'}</span>
                    </div>
                )}
                {TOUCH && (
                    <div class="ct-pad">
                        <button class="ct-tb ct-b" {...hold('b')}>Mjukt</button>
                        <button class="ct-tb ct-a" {...hold('a')}>Hårt</button>
                    </div>
                )}
            </>
        );
    };
});
