// A court match's HUD (AGENTS.md section 45): the score board at the top (the two sides in their
// kits, the clock, sudden death), the big words of a goal, how to play, the touch buttons (Skjut
// and Passa with the ball, Byt and Tackla without), and the end screen. While a match is on the
// body has `court-play`, and court.css hides the town's HUD but the menu.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { pressLeave } from '../games/Leave.tsx';
import { closeResult, court, courtTouch } from './session.ts';
import { KITS } from './Court.tsx';
import './court.css';

const stop = (e: Event) => e.stopPropagation();
const clock = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const hold = (k: keyof typeof courtTouch) => ({
    onPointerDown: (e: Event) => { e.stopPropagation(); e.preventDefault(); courtTouch[k] = true; },
    onPointerUp: () => { courtTouch[k] = false; },
    onPointerCancel: () => { courtTouch[k] = false; },
    onPointerLeave: () => { courtTouch[k] = false; },
});

function side(t: number, seat: number, two: boolean): string {
    if (t === seat) return two ? 'Du' : 'Ditt lag';
    return two ? 'Motståndaren' : 'Datorn';
}

export const CourtHud = component(() => {
    let was = false;
    return () => {
        const c = court;
        const on = c.on && !c.result;
        if (on !== was) { was = on; document.body.classList.toggle('court-play', on); }
        if (!c.on && !c.result) return <></>;
        const r = c.result;
        if (r) {
            const mine = r.score[r.seat]!, theirs = r.score[1 - r.seat]!;
            const word = r.aborted ? 'Matchen avbröts' : mine > theirs ? 'Ni vann!' : mine < theirs ? (r.two ? 'Motståndaren vann' : 'Datorn vann') : 'Oavgjort';
            return (
                <div class="ct-end" onPointerDown={stop}>
                    <div class="ct-end-head">{!r.aborted && mine > theirs ? '🏆 ' : ''}{word}</div>
                    <div class="ct-end-score">
                        <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{side(0, r.seat, r.two)}</span>
                        <b>{r.score[0]} – {r.score[1]}</b>
                        <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{side(1, r.seat, r.two)}</span>
                    </div>
                    <p>Tack för matchen! Spela igen vid tavlan bredvid planen.</p>
                    <button class="ct-btn" onClick={closeResult}>Stäng</button>
                </div>
            );
        }
        return (
            <>
                <div class="ct-bar" onPointerDown={stop}>
                    <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{side(0, c.seat, c.two)}</span>
                    <b class="ct-score">{c.score[0]}</b>
                    <span class={c.ot ? 'ct-clock ot' : 'ct-clock'}>{c.ot ? 'Sudden death ' : ''}{clock(c.clock)}</span>
                    <b class="ct-score">{c.score[1]}</b>
                    <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{side(1, c.seat, c.two)}</span>
                    <button class="ct-quit" onClick={() => pressLeave()}>Lämna</button>
                </div>
                {c.banner && <div class="ct-banner" style={{ color: c.bannerTeam >= 0 ? KITS[c.bannerTeam]!.shirt : '#F6EFE4' }}>{c.banner}</div>}
                {!TOUCH && (
                    <div class="ct-help" onPointerDown={stop}>
                        <span><kbd>WASD</kbd> {c.kind === 'hockey' ? 'åk (släpp: glid)' : 'spring'}</span>
                        <span><kbd>Shift</kbd> spurta</span>
                        <span><kbd>Mellanslag</kbd> {c.hasBall ? 'skjut (håll för hårdare)' : 'byt spelare'}</span>
                        <span><kbd>E</kbd> {c.hasBall ? 'passa' : 'tackla'}</span>
                    </div>
                )}
                {TOUCH && (
                    <div class="ct-pad">
                        <button class="ct-tb ct-b" {...hold('b')}>{c.hasBall ? 'Passa' : 'Tackla'}</button>
                        <button class={c.charge >= 0 ? 'ct-tb ct-a on' : 'ct-tb ct-a'} {...hold('a')}>{c.hasBall ? 'Skjut' : 'Byt'}</button>
                        <button class="ct-tb ct-s" {...hold('sprint')}>Spurt</button>
                    </div>
                )}
            </>
        );
    };
});
