// The basketball match's score, big words, help and touch buttons (docs/design/basket-match.md). The way
// out, the mic and the sound are the bar's (games/GameBar.tsx).
import { component } from 'sigx';
import { basketball as K } from '@elmhood/sports';
import { Key } from '../hud/Key.tsx';
import { COURT, named } from '../input/games.ts';
import { fingers, told } from '../input/playing.ts';
import { courtTouch, hold } from '../court/input.ts';
import { HOOP_KITS, sideWord } from '../court/sides.ts';
import { closeLive, live3, tally, type Tally } from './session.ts';
import '../court/court.css';
import './match.css';

const stop = (e: Event) => e.stopPropagation();
const clock = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const LINES: [string, (t: Tally) => string][] = [
    ['Skott', (t) => `${t.baskets}/${t.shots}`], ['Treor', (t) => `${t.threes}`], ['Dunkar', (t) => `${t.dunks}`], ['Blockader', (t) => `${t.blocks}`],
];

export const LiveHud = component(() => () => {
    const c = live3;
    if (!c.on) return <></>;
    const r = c.result, team = (t: number) => <span class="lm-team" style={{ background: HOOP_KITS[t]!.shirt, color: HOOP_KITS[t]!.ink }}>{sideWord(t, r ? r.seat : c.seat, r ? r.two : c.two, r ? r.mates : c.mates)}</span>;
    if (r) {
        const us = r.score[r.seat]!, them = r.score[1 - r.seat]!;
        return (
            <div class="ct-end lm-end" onPointerDown={stop}>
                <div class="ct-end-head">{r.aborted ? 'Matchen avbröts' : us > them ? '🏆 Ni vann!' : us === them ? 'Oavgjort' : r.two ? 'Motståndarna vann' : 'Datorn vann'}</div>
                <div class="ct-end-score">{team(0)}<b>{r.score[0]} – {r.score[1]}</b>{team(1)}</div>
                <div class="ct-stats">
                    <small>Sedan du kom in</small>
                    {LINES.flatMap(([word, of]) => [<b>{of(tally[0]!)}</b>, <span>{word}</span>, <b>{of(tally[1]!)}</b>])}
                </div>
                <p>{c.name}</p>
                <button class="ct-btn" onClick={closeLive}>Stäng</button>
            </div>
        );
    }
    const first = c.clock > K.SECONDS - 14 && !c.extra, hint = c.ball
        ? told({ touch: 'Håll Skjut och släpp på grönt', keys: 'Håll mellanslag och släpp på grönt', pad: `Håll ${named(COURT.a)} och släpp på grönt` })
        : 'Spring mot korgen och skjut: dunk!';
    return (
        <>
            <div class="lm-bar" onPointerDown={stop}>
                {team(0)}<b>{c.score[0]}</b>
                <span class={c.extra ? 'lm-clock lm-extra' : 'lm-clock'}>{clock(c.clock)}</span>
                <b>{c.score[1]}</b>{team(1)}
                {c.shotClock > 0 && c.shotClock <= 6 && <i class="lm-shot">{c.shotClock}</i>}
            </div>
            {first && !c.banner && <div class="lm-tip">{c.seat === 0 ? 'Er korg är till höger →' : '← Er korg är till vänster'} · {hint}</div>}
            {(c.banner || c.error) && <div class="lm-word" key={c.banner} style={{ '--side': c.bannerSide >= 0 ? HOOP_KITS[c.bannerSide]!.shirt : '#1a0b2b' }}>{c.error || c.banner}</div>}
            {fingers() ? (
                <div class="ct-pad lm-pad">
                    <button class="ct-tb ct-b" {...hold('b')}>{c.ball ? 'Passa' : c.near ? 'Sno' : 'Byt'}</button>
                    <button class={courtTouch.a ? 'ct-tb ct-a on' : 'ct-tb ct-a'} {...hold('a')}>{c.ball ? 'Skjut' : 'Hoppa'}</button>
                    <button class="ct-tb ct-s" {...hold('sprint')}>Spurt</button>
                </div>
            ) : (
                <div class="ct-help lm-help" onPointerDown={stop}>
                    <span><Key k="WASD" pad={COURT.run[1]} /> spring</span>
                    <span><Key k="Shift" pad={COURT.sprint[1]} /> spurta</span>
                    <span><Key k="Mellanslag" pad={COURT.a[1]} /> {c.ball ? 'skjut: släpp på grönt' : 'hoppa'}</span>
                    <span><Key k="E" pad={COURT.b[1]} /> {c.ball ? 'passa' : c.near ? 'sno bollen' : 'byt spelare'}</span>
                </div>
            )}
        </>
    );
});
