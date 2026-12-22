// A court match's HUD (AGENTS.md section 45): the score board at the top (the two sides in their
// kits, the clock, sudden death), the big words of a goal, how to play, the touch buttons (Skjut
// and Passa with the ball, Byt and Tackla without), and the end screen. While a match is on the
// body has `court-play`, and court.css hides the town's HUD but the menu.
import { component } from 'sigx';
import { FOTBOLL, INNEBANDY } from '@elmhood/sports';
import { TOUCH } from '../device.ts';
import { pressLeave } from '../games/Leave.tsx';
import { chances, closeResult, court, courtTouch } from './session.ts';
import { sideWord as side } from './sides.ts';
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


export const CourtHud = component(() => {
    let was = false;
    return () => {
        const c = court;
        const hall = c.kind === 'innebandy';
        const styled = c.kind === 'fotboll' || hall;
        const theme = hall ? ' ct-hall' : styled ? ' ct-foot' : '';
        const on = c.on && !c.result;
        if (on !== was) { was = on; document.body.classList.toggle('court-play', on); }
        if (!c.on && !c.result) return <></>;
        const r = c.result;
        if (r) {
            const mine = r.score[r.seat]!, theirs = r.score[1 - r.seat]!;
            const word = r.aborted ? 'Matchen avbröts' : mine > theirs ? 'Ni vann!' : mine < theirs ? (r.two ? 'Motståndarna vann' : 'Datorn vann') : 'Oavgjort';
            return (
                <div class={'ct-end' + theme} onPointerDown={stop}>
                    <div class="ct-end-head">{!r.aborted && mine > theirs ? '🏆 ' : ''}{word}</div>
                    <div class="ct-end-score">
                        <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{side(0, r.seat, r.two, r.mates)}</span>
                        <b>{r.score[0]} – {r.score[1]}</b>
                        <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{side(1, r.seat, r.two, r.mates)}</span>
                    </div>
                    {styled && <div class="ct-stats">
                        <small>Sedan du kom in</small>
                        <b>{chances[0]!.shot}</b><span>Skott</span><b>{chances[1]!.shot}</b>
                        <b>{chances[0]!.save}</b><span>Räddningar</span><b>{chances[1]!.save}</b>
                    </div>}
                    <p>{styled ? c.name : 'Tack för matchen! Spela igen vid tavlan bredvid planen.'}</p>
                    <button class="ct-btn" onClick={closeResult}>Stäng</button>
                </div>
            );
        }
        return (
            <>
                <div class={'ct-bar' + theme} onPointerDown={stop}>
                    <span class="ct-team" style={{ background: KITS[0]!.shirt }}>{side(0, c.seat, c.two, c.mates)}</span>
                    <b class="ct-score">{c.score[0]}</b>
                    <span class={c.ot ? 'ct-clock ot' : 'ct-clock'}>{c.ot ? 'Sudden death ' : ''}{clock(c.clock)}</span>
                    <b class="ct-score">{c.score[1]}</b>
                    <span class="ct-team ct-team-1" style={{ background: KITS[1]!.shirt }}>{side(1, c.seat, c.two, c.mates)}</span>
                    <button class="ct-quit" onClick={() => pressLeave()}>Lämna</button>
                </div>
                {styled && !c.ot && c.clock > (hall ? INNEBANDY : FOTBOLL).seconds - 12 && <div class={'ct-tip' + theme}>
                    {c.seat === 0 ? 'Anfall →' : '← Anfall'} · {c.hasBall ? hall ? 'Håll för dragskott · släpp!' : 'Spurt + passa i djupled' : TOUCH ? hall ? 'Håll Jaga' : 'Håll Byt för att jaga' : 'Håll mellanslag för att jaga'}
                </div>}
                {c.banner && <div class={'ct-banner' + theme} style={{ color: c.bannerTeam >= 0 ? KITS[c.bannerTeam]!.shirt : '#F6EFE4' }}>{c.banner}</div>}
                {!TOUCH && (
                    <div class="ct-help" onPointerDown={stop}>
                        <span><kbd>WASD</kbd> {c.kind === 'hockey' ? 'åk (släpp: glid)' : 'spring'}</span>
                        <span><kbd>Shift</kbd> spurta</span>
                        <span><kbd>Mellanslag</kbd> {c.hasBall ? 'skjut (håll för hårdare)' : 'byt spelare'}</span>
                        <span><kbd>E</kbd> {c.hasBall ? 'passa' : hall ? 'bryt' : 'tackla'}</span>
                    </div>
                )}
                {TOUCH && (
                    <div class={'ct-pad' + theme}>
                        <button class="ct-tb ct-b" {...hold('b')}>{c.hasBall ? 'Passa' : hall ? 'Bryt' : 'Tackla'}</button>
                        <button class={c.charge >= 0 ? 'ct-tb ct-a on' : 'ct-tb ct-a'} {...hold('a')}>{c.hasBall ? styled && c.charge >= 0 ? 'Släpp!' : 'Skjut' : hall ? 'Jaga' : 'Byt'}</button>
                        <button class="ct-tb ct-s" {...hold('sprint')}>Spurt</button>
                    </div>
                )}
            </>
        );
    };
});
