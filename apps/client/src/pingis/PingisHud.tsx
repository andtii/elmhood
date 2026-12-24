// A pingis match's HUD (AGENTS.md section 56): the score at the top (rundpingis: who is still in,
// our lives, the final's score), the big words of a point, one line on what to do now (serve, run
// round the table, your place in the queue), the keys or the touch buttons, and the end screen.
// While a match is on the body has `court-play`, as on a court: the town's touch buttons step aside.
import { component } from 'sigx';
import { RUND, LIVES } from '@elmhood/sports';
import { Key } from '../hud/Key.tsx';
import { named, PINGIS } from '../input/games.ts';
import { fingers, hands, told } from '../input/playing.ts';
import { closeResult, pingis, pingisTouch } from './session.ts';
import '../court/court.css';
import './pingis.css';

const stop = (e: Event) => e.stopPropagation();
const hold = (k: keyof typeof pingisTouch) => ({
    onPointerDown: (e: Event) => { e.stopPropagation(); e.preventDefault(); pingisTouch[k] = true; },
    onPointerUp: () => { pingisTouch[k] = false; },
    onPointerCancel: () => { pingisTouch[k] = false; },
    onPointerLeave: () => { pingisTouch[k] = false; },
});
const nth = (n: number) => (n === 1 ? '1:a' : n === 2 ? '2:a' : `${n}:e`);

/** The line on what to do now. */
function doingText(): string {
    const p = pingis;
    switch (p.doing) {
        case 'serve': return told({ touch: 'Din serve · tryck Serva', keys: 'Din serve · Enter eller klick', pad: `Din serve · ${named(PINGIS.serve)}` });
        case 'run': return told({ touch: 'Runt bordet · håll Spring', keys: 'Runt bordet · håll Shift', pad: `Runt bordet · håll ${named(PINGIS.sprint)}` });
        case 'queue': return p.place <= 1 ? 'Du är först i kön: nästa boll är din!' : `Du är ${nth(p.place)} i kön · snart din tur`;
        case 'out': return p.final ? 'Du är ute · titta på finalen' : 'Du är ute · titta på resten';
        default: return '';
    }
}

export const PingisHud = component(() => {
    return () => {
        const p = pingis;
        if (!p.on && !p.result) return <></>;
        const r = p.result;
        if (r) {
            return (
                <div class="pg-end" onPointerDown={stop}>
                    <div class="pg-end-head">{r.word}</div>
                    {r.score && <div class="pg-end-score">{r.score}</div>}
                    <p>Längsta duellen · {p.best} {p.best === 1 ? 'retur' : 'returer'}</p>
                    <button class="pg-btn" onClick={closeResult}>Stäng</button>
                </div>
            );
        }
        const rund = p.mode === RUND;
        const doing = doingText();
        const them = p.two ? 'De' : 'Datorn', us = p.mates ? 'Ni' : 'Du';
        return (
            <>
                <div class="pg-bar" onPointerDown={stop}>
                    {!rund && (
                        <>
                            <span class="pg-name pg-us">{us}</span>
                            <b class="pg-score">{p.score[p.side]}</b>
                            <span class="pg-dash">–</span>
                            <b class="pg-score">{p.score[1 - p.side]}</b>
                            <span class="pg-name">{them}</span>
                        </>
                    )}
                    {rund && !p.final && (
                        <>
                            <span class="pg-name">Rundpingis</span>
                            <span class="pg-left">{p.alive} kvar</span>
                            <span class="pg-lives" title="Dina liv">{Array.from({ length: LIVES }, (_, i) => <i class={i < p.lives ? 'on' : ''}>●</i>)}</span>
                        </>
                    )}
                    {rund && p.final && (
                        <>
                            <span class="pg-name">Final</span>
                            <b class="pg-score">{p.score[0]}</b>
                            <span class="pg-dash">–</span>
                            <b class="pg-score">{p.score[1]}</b>
                            <small class="pg-left">först till 3</small>
                        </>
                    )}
                </div>
                {!p.viewError && !p.why && p.stroke && <div class="pg-stroke">{p.stroke}{p.rally > 0 ? ' · ' + p.rally : ''}</div>}
                {(p.viewError || p.why) && <div class="pg-why">{p.viewError || p.why}</div>}
                {p.banner && <div class={p.good ? 'pg-banner' : 'pg-banner bad'}>{p.banner}</div>}
                {doing && <div class={`pg-doing pg-${p.doing}`}>{doing}</div>}
                {hands() === 'pad' && !doing && (
                    <div class="pg-help" onPointerDown={stop}>
                        {[PINGIS.move, PINGIS.skruv, PINGIS.skar].map((d) => <span><Key k="" pad={d[1]} /> {d[0]}</span>)}
                    </div>
                )}
                {hands() === 'keys' && !doing && (
                    <div class="pg-help" onPointerDown={stop}>
                        <span><kbd>Mus</kbd>/<kbd>A D</kbd> följ ringen</span>
                        <span><kbd>Mellanslag</kbd>/<kbd>klick</kbd> skruv</span>
                        <span><kbd>E</kbd>/<kbd>högerklick</kbd> skär</span>
                        <span><kbd>W S</kbd> långt, kort</span>
                    </div>
                )}
                {fingers() && (
                    <div class="pg-pad">
                        {p.doing === 'run' || p.doing === 'queue'
                            ? <button class="pg-tb pg-run" {...hold('sprint')}>Spring</button>
                            : (
                                <>
                                    <button class="pg-tb pg-skar" {...hold('skar')}>Skär</button>
                                    <button class="pg-tb pg-skruv" {...hold('skruv')}>Skruv</button>
                                    {p.doing === 'serve' && <button class="pg-tb pg-serve" {...hold('serve')}>Serva</button>}
                                </>
                            )}
                    </div>
                )}
                {fingers() && p.doing === 'play' && <div class="pg-hint">Följ ringen · slaget går av sig självt</div>}
            </>
        );
    };
});
