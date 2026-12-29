// Boule's HUD (section 62): the scoreboard (zone B: each side's dot, name, points and balls left),
// "Närmast lillen" beside it once a ball lies by the jack, the computer's strength before the first
// throw, and while I aim the throw's screen: drag on the court to aim (as far as the finger), the
// loft's three buttons, the skruv, and the power bar (pull down and let go, or hold Space). With a finger: it slides the target
// along from anywhere, the distance stands by the target, and Kasta is a large button by the thumb.
import { component } from 'sigx';
import { bouleAimed, jackRange, BOULE_TO, type BouleCard } from '@elmhood/protocol';
import { BOULE, padLine } from '../input/games.ts';
import { fingers, told } from '../input/playing.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { isPutAway, iPlayIn, play } from '../games/state.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { Levels } from '../games/Levels.tsx';
import { playAgain, quitGame } from '../games/Leave.tsx';
import { pullPower } from '../pool/frame.ts';
import { myTurn } from '../hud/xTurn.ts';
import { mySide, bouleAct, LOFTS } from './Boule.tsx';
import { difference, ballsLeft, distWord, endWords, leadWords, mayChooseLevel, sideName, SIDE_COLOUR, slid, standings, turnWords } from './rules.ts';
import { boule, bouleCard, boulePress, myBouleCard, sendBoule } from './store.ts';
import './boule.css';

/** A finger that moved less (px) tapped. */
const TAP = 8;
const stop = (e: Event) => e.stopPropagation();
const setLevel = (level: number) => sendBoule({ type: 'boule', action: 'level', dx: 0, dy: 1, power: 0, loft: 0, spin: 0, level });
const leave = () => { bouleAct.away(true); quitGame(); };
gameScreen({ kind: 'boule', on: () => boule.on, full: true, leave });

function shownCard(): BouleCard | null {
    const c = bouleCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    return c.seats.some((s) => s.id === play.myId) && (c.over || iPlayIn(c.game)) ? c : null;
}

function Board(props: { c: BouleCard }) {
    const c = props.c, me = play.myId;
    const turnSide = c.seats.find((s) => s.id === c.turn)?.side ?? -1;
    const near = standings(boule.rolling && c.shot ? c.shot.from : c.balls, c.sides);
    return (
        <div class={c.over ? 'bl-top bl-finish' : 'bl-top'} data-game onPointerDown={stop}>
            <div class="bl-board">
                <strong class="bl-title">FISKEVÄGEN · {c.over ? 'SLUTRESULTAT' : 'BOULE'}</strong>
                {[...Array(c.sides).keys()].map((s) => (
                    <div class={`bl-side${s === turnSide && !c.over ? ' on' : ''}`}>
                        <i class="bl-dot" style={{ background: SIDE_COLOUR[s] }} />
                        <b>{sideName(c, s, me)}</b>
                        {c.sides > 1 && <span class="bl-pts">{c.score[s]}</span>}
                        <small>{'●'.repeat(Math.max(0, ballsLeft(c, s)))}</small>
                    </div>
                ))}
                <div class="bl-line">{c.over ? endWords(c, me) : boule.rolling ? 'Klotet är i spel' : `${turnWords(c, me)} · omgång ${c.round} · till ${BOULE_TO}`}</div>
                {c.over && <div class="bl-end"><button class="on" onClick={() => playAgain(c.board, c.game)}>Nytt parti</button><button onClick={quitGame}>Klar</button></div>}
                {near[0] && !c.over && <div class="bl-line bl-margin">{difference(near) || 'Närmast ' + distWord(near[0].best)}{near[0].best <= .1 ? ' · Inom 10 cm!' : ''}</div>}
                {mayChooseLevel(c, me) && (
                    <Levels level={c.level} alone="Träna" set={setLevel} />
                )}
            </div>
            {near.length > 0 && !c.over && (
                <div class="bl-near">
                    <b>Närmast lillen</b>
                    <small>{leadWords(c, c.balls, me)}</small>
                    {near.map((n, i) => (
                        <div class={i === 0 ? 'first' : ''}><i class="bl-dot" style={{ background: SIDE_COLOUR[n.side] }} /> {sideName(c, n.side, me)} <em>{distWord(n.best)}</em></div>
                    ))}
                </div>
            )}
        </div>
    );
}

function Zoom() {
    return <button class="bl-zoom" onClick={() => { boule.measure = !boule.measure; }}>{boule.measure ? 'Översikt' : 'Mät'}</button>;
}

const Aim = component((ctx) => {
    const ui = ctx.signal({ tick: 0 }), timer = setInterval(() => { ui.tick++; }, 150);   // (the label finds its place once the camera is there)
    ctx.onUnmounted(() => clearInterval(timer));
    // a finger slides the target along from wherever it is put down (rules.ts `slid`); a tap, or the mouse, puts it there
    let drag = -1, slide: { from: { x: number; y: number }; target: { x: number; y: number }; moved: boolean } | null = null, bar: { id: number; y: number; h: number } | null = null;
    const down = (e: PointerEvent) => { e.preventDefault(); if (drag >= 0) return;
        drag = e.pointerId;
        const target = e.pointerType === 'touch' ? bouleAct.target() : null;
        slide = target && { from: { x: e.clientX, y: e.clientY }, target, moved: false };
        if (!slide) bouleAct.touch(e.clientX, e.clientY);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (e.pointerId !== drag) return;
        const at = { x: e.clientX, y: e.clientY };
        if (!slide) { bouleAct.touch(at.x, at.y); return; }
        if (!slide.moved && Math.hypot(at.x - slide.from.x, at.y - slide.from.y) < TAP) return;
        slide.moved = true;
        const to = slid(slide.target, slide.from, at);
        bouleAct.touch(to.x, to.y);
    };
    const end = (e: PointerEvent) => {
        if (e.pointerId !== drag) return;
        if (slide && !slide.moved && e.type === 'pointerup') bouleAct.touch(e.clientX, e.clientY);
        drag = -1; slide = null;
    };
    const barDown = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bar = { id: e.pointerId, y: e.clientY, h: r.height }; boule.pulling = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const barMove = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); boule.power = pullPower(e.clientY - bar.y, bar.h * 0.9); } };
    const barUp = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); bar = null; bouleAct.throw(); } };
    return () => {
        const c = myBouleCard();
        if (!c) return null;
        void ui.tick;
        const touch = fingers(), at = bouleAct.target(), far = distWord(bouleAimed(c.len, boule.power));
        const shoot = c.balls.some(s => s.kind === 0 && s.side !== mySide(c));
        const advice = c.jackNext ? 'Lillen · sikta ' + jackRange(c.len).join('–') + ' m' : shoot ? 'Lägg nära eller skjut bort ett klot' : 'Försök komma inom 10 cm';
        return (
        <div class="bl-aim" data-game data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <div class="bl-hint">{advice}<small>{told({ touch: 'Dra med tummen: målet följer med. Tryck på Kasta.', keys: 'Klick eller pilar · Skift finjusterar · 1–3 höjd · Q/E skruv · Enter kastar', pad: padLine(shoot ? BOULE : { ...BOULE, shoot: ['', 'RT'] }) })}</small></div>
            <div class="bl-tools" onPointerDown={stop}>
                <button onClick={() => bouleAct.away(true)}>Kliv åt sidan</button>
            </div>
            <div class="bl-actions" onPointerDown={stop}>
                {!c.jackNext && <Zoom />}
                {shoot && <button onClick={() => bouleAct.shoot()}>Sikta för skott</button>}
            </div>
            <div class="bl-panel"  onPointerDown={stop}>
                <div class="bl-lofts">{['Rulla', 'Halvlobb', 'Bromslobb'].map((w, i) => <button class={boule.loft === LOFTS[i] ? 'on' : ''} onClick={() => { boule.loft = LOFTS[i]!; }}>{w}</button>)}</div>
                <label class="bl-spin">Skruv
                    <input type="range" min="-1" max="1" step="0.25" value={String(-boule.spin)} onInput={(e: Event) => { boule.spin = -Number((e.target as HTMLInputElement).value); }} />
                </label>
                {!touch && <button class="bl-throw" onClick={() => bouleAct.throw()}>Kasta · {far}</button>}
            </div>
            {touch && at && <div class="bl-far" style={{ left: `${Math.round(at.x)}px`, top: `${Math.round(at.y)}px` }}>{far}</div>}
            {touch && <div class="bl-pad"><b>Sikta</b><small>dra här</small></div>}
            {touch && <button class="bl-throw bl-big" onPointerDown={stop} onClick={() => bouleAct.throw()}>Kasta<small>{far}</small></button>}
            {/* (with a finger one aims as far as the throw goes: a bar to pull would lie under the thumb and aim anew) */}
            {!touch && <div class="bl-bar" onPointerDown={barDown} onPointerMove={barMove} onPointerUp={barUp} onPointerCancel={() => { bar = null; boule.pulling = false; }}>
                <div class="bl-fill" style={{ height: `${Math.round(boule.power * 100)}%` }} />
                <span>{told({ touch: '', keys: 'Håll\nSpace', pad: '' })}</span>
            </div>}
        </div>
    );
    };
});

export const BouleHud = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const timer = setInterval(() => { if (bouleCard.card) ui.tick++; }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.tick;
        const c = shownCard();
        return (
            <>
                {c && <Board c={c} />}
                {boule.aiming && <Aim />}
                {boule.on && !boule.aiming && <div class="bl-tools bl-watch" data-game onPointerDown={stop}>{!boule.rolling && c && !c.jackNext && <Zoom />}<button onClick={() => bouleAct.away(true)}>Kliv åt sidan</button></div>}
                {boule.away && !!myBouleCard() && myTurn('boule') && <PromptButton cls="bl-prompt" text="🟤 Tillbaka till banan" k="X" press={() => { boulePress.pressed = true; }} />}
                {boule.note && <div class="bl-note" data-game>{boule.note}</div>}
            </>
        );
    };
});
