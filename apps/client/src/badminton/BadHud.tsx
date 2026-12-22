import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { pressLeave } from '../games/Leave.tsx';
import { KITS } from '../court/Court.tsx';
import { bad, badTouch, closeBadResult } from './session.ts';
import { badminton as B } from '@elmhood/sports';
import '../court/court.css';
import './hall.css';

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
                <div class="ct-end bd-panel" onPointerDown={stop}>
                    <div class="ct-end-head">{word}</div>
                    <div class="ct-end-score">
                        <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{who(0, r.seat, r.two)}</span>
                        <b>{r.score[0]} – {r.score[1]}</b>
                        <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{who(1, r.seat, r.two)}</span>
                    </div>
                    <p>{!r.aborted && mine > theirs ? 'Snyggt spelat!' : 'Bra kämpat!'} Längsta duellen blev {c.best} slag.</p>
                    <button class="ct-btn" onClick={closeBadResult}>Stäng</button>
                </div>
            );
        }
        const mine = c.phase === B.SERVING && c.server === c.seat;
        return (
            <>
                <div class="ct-bar bd-panel" onPointerDown={stop}>
                    <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{who(0, c.seat, c.two)}</span>
                    <b class="ct-score">{c.score[0]}</b>
                    <span class="ct-clock">{c.stroke ? c.stroke + ' · ' + c.rally : 'till ' + B.POINTS}</span>
                    <b class="ct-score">{c.score[1]}</b>
                    <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{who(1, c.seat, c.two)}</span>
                    <button class="ct-quit" onClick={() => pressLeave()}>Lämna</button>
                </div>
                {(c.banner || mine || c.error) && <div class="ct-banner bd-call" style={{ color: '#F6EFE4' }}>{c.error || c.banner || 'Din serve'}</div>}
                {!TOUCH && (
                    <div class="ct-help bd-panel" onPointerDown={stop}>
                        <span><kbd>WASD</kbd>till guldringen · automatiskt slag</span>
                        <span><kbd>Mellanslag</kbd> smash</span><span><kbd>E</kbd>kort</span>
                    </div>
                )}
                {TOUCH && (
                    <div class="ct-pad bd-pad">
                        <button class="ct-tb ct-a" {...hold('a')}>Smash</button>
                        <button class="ct-tb ct-b" {...hold('b')}>Kort</button>
                    </div>
                )}
            </>
        );
    };
});
