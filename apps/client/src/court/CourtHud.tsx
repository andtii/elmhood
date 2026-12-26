// A court match's HUD (AGENTS.md section 45): the score board at the top (the two sides in their
// kits, the clock, sudden death), the big words of a goal, how to play, the touch buttons (Skjut
// and Passa with the ball, Byt and Tackla without), and the end screen. The way out, the
// mic and the sound are the bar's (games/GameBar.tsx), which puts `court-play` on the body meanwhile.
import { component } from 'sigx';
import { Key } from '../hud/Key.tsx';
import { COURT, named } from '../input/games.ts';
import { fingers, told } from '../input/playing.ts';
import { sportOf } from './sports.ts';
import { chances, closeResult, court, courtTouch } from './session.ts';
import { sideWord as side } from './sides.ts';
import { KITS } from './kits.ts';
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
    return () => {
        const c = court;
        const hall = c.kind === 'innebandy';
        const ice = c.kind === 'hockey';
        const theme = hall ? ' ct-hall' : ice ? ' ct-ice' : ' ct-foot';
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
                    <div class="ct-stats">
                        <small>Sedan du kom in</small>
                        <b>{chances[0]!.shot}</b><span>Skott</span><b>{chances[1]!.shot}</b>
                        <b>{chances[0]!.save}</b><span>Räddningar</span><b>{chances[1]!.save}</b>
                    </div>
                    <p>{c.name}</p>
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
                </div>
                {!c.ot && c.clock > sportOf(c.kind).rules.seconds - 12 && <div class={'ct-tip' + theme}>
                    {c.seat === 0 ? 'Anfall →' : '← Anfall'} · {c.hasBall ? ice ? 'Spurt + passa via sargen' : hall ? 'Håll för dragskott · släpp!' : 'Håll Skjut och släpp!' : told({ touch: hall || ice ? 'Håll Jaga' : 'Håll Jaga för att ta bollen', keys: 'Håll mellanslag för att jaga', pad: `Håll ${named(COURT.a)} för att jaga` })}
                </div>}
                {c.banner && <div class={'ct-banner' + theme} style={{ color: c.bannerTeam >= 0 ? KITS[c.bannerTeam]!.shirt : '#F6EFE4' }}>{c.banner}</div>}
                {!fingers() && (
                    <div class="ct-help" onPointerDown={stop}>
                        <span><Key k="WASD" pad={COURT.run[1]} /> {c.kind === 'hockey' ? 'åk (släpp: glid)' : 'spring'}</span>
                        <span><Key k="Shift" pad={COURT.sprint[1]} /> spurta</span>
                        <span><Key k="Mellanslag" pad={COURT.a[1]} /> {c.hasBall ? 'skjut (håll för hårdare)' : hall || ice ? 'byt spelare' : 'jaga bollen (håll)'}</span>
                        <span><Key k="E" pad={COURT.b[1]} /> {c.hasBall ? 'passa' : hall ? 'bryt' : 'tackla'}</span>
                    </div>
                )}
                {fingers() && (
                    <div class={'ct-pad' + theme}>
                        <button class="ct-tb ct-b" {...hold('b')}>{c.hasBall ? 'Passa' : hall ? 'Bryt' : 'Tackla'}</button>
                        <button class={c.charge >= 0 ? 'ct-tb ct-a on' : 'ct-tb ct-a'} {...hold('a')}>{c.hasBall ? c.charge >= 0 ? 'Släpp!' : 'Skjut' : 'Jaga'}</button>
                        <button class="ct-tb ct-s" {...hold('sprint')}>Spurt</button>
                    </div>
                )}
            </>
        );
    };
});
