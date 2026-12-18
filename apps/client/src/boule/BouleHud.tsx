// Boule's HUD (section 62): the scoreboard (zone B: each side's dot, name, points and balls left),
// "Närmast lillen" beside it once a ball lies by the jack, the computer's strength before the first
// throw, and while I aim the throw's screen: drag on the court to aim (as far as the finger), the
// loft's three buttons, the skruv, and the power bar (pull down and let go, or hold Space).
import { component } from 'sigx';
import { BOULE_TO, type BouleCard } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { isPutAway, iPlayIn, play } from '../games/state.ts';
import { playAgain, pressLeave, quitGame } from '../games/Leave.tsx';
import { pullPower } from '../pool/frame.ts';
import { bouleAct, LOFTS } from './Boule.tsx';
import { ballsLeft, distWord, endWords, leadWords, mayChooseLevel, sideName, SIDE_COLOUR, standings, turnWords } from './rules.ts';
import { boule, bouleCard, boulePress, myBouleCard, sendBoule } from './store.ts';
import './boule.css';

const stop = (e: Event) => e.stopPropagation();
const setLevel = (level: number) => sendBoule({ type: 'boule', action: 'level', dx: 0, dy: 1, power: 0, loft: 0, spin: 0, level });
const leave = () => { bouleAct.away(true); quitGame(); };

function shownCard(): BouleCard | null {
    const c = bouleCard.card;
    if (!c || isPutAway(c.game) || !play.games.some((g) => g.id === c.game)) return null;
    return c.seats.some((s) => s.id === play.myId) && (c.over || iPlayIn(c.game)) ? c : null;
}

function Board(props: { c: BouleCard }) {
    const c = props.c, me = play.myId;
    const turnSide = c.seats.find((s) => s.id === c.turn)?.side ?? -1;
    const near = standings(c.balls, c.sides);
    return (
        <div class="bl-top" onPointerDown={stop}>
            <div class="bl-board">
                {[...Array(c.sides).keys()].map((s) => (
                    <div class={`bl-side${s === turnSide && !c.over ? ' on' : ''}`}>
                        <i class="bl-dot" style={{ background: SIDE_COLOUR[s] }} />
                        <b>{sideName(c, s, me)}</b>
                        {c.sides > 1 && <span class="bl-pts">{c.score[s]}</span>}
                        <small>{'●'.repeat(Math.max(0, ballsLeft(c, s)))}</small>
                    </div>
                ))}
                <div class="bl-line">{c.over ? endWords(c, me) : `${turnWords(c, me)} · omgång ${c.round} · till ${BOULE_TO}`}</div>
                {c.over && <div class="bl-end"><button class="on" onClick={() => playAgain(c.board, c.game)}>Nytt parti</button><button onClick={() => quitGame()}>Lämna</button></div>}
                {mayChooseLevel(c, me) && (
                    <div class="bl-level">
                        <span>Datorn:</span>
                        {['Träna', 'Nybörjare', 'Lätt', 'Medel', 'Svår'].map((w, i) => <button class={c.level === i ? 'on' : ''} onClick={() => setLevel(i)}>{w}</button>)}
                    </div>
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

const Aim = component(() => {
    let drag = -1, bar: { id: number; y: number; h: number } | null = null;
    const down = (e: PointerEvent) => { e.preventDefault(); drag = e.pointerId; bouleAct.touch(e.clientX, e.clientY); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (e.pointerId === drag) bouleAct.touch(e.clientX, e.clientY); };
    const end = (e: PointerEvent) => { if (e.pointerId === drag) drag = -1; };
    const barDown = (e: PointerEvent) => {
        e.stopPropagation(); e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        bar = { id: e.pointerId, y: e.clientY, h: r.height }; boule.pulling = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const barMove = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); boule.power = pullPower(e.clientY - bar.y, bar.h * 0.9); } };
    const barUp = (e: PointerEvent) => { if (bar && e.pointerId === bar.id) { e.stopPropagation(); bar = null; bouleAct.throw(); } };
    return () => (
        <div class="bl-aim" data-hud-free onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <div class="bl-hint">{TOUCH ? 'Dra på banan för att sikta · dra mätaren ner och släpp' : 'Klicka på banan · A/D sikte · W/S kraft · 1–3 lobb · Q/E skruv · håll Space eller Enter'}</div>
            <div class="bl-tools" onPointerDown={stop}>
                <button onClick={() => bouleAct.away(true)}>Kliv åt sidan</button>
                <button class="bl-quit" onClick={() => pressLeave(leave)}>Lämna</button>
            </div>
            <div class="bl-panel" onPointerDown={stop}>
                <div class="bl-lofts">{['Rulla', 'Halvlobb', 'Lobb'].map((w, i) => <button class={boule.loft === LOFTS[i] ? 'on' : ''} onClick={() => { boule.loft = LOFTS[i]!; }}>{w}</button>)}</div>
                <label class="bl-spin">Skruv
                    <input type="range" min="-1" max="1" step="0.25" value={String(-boule.spin)} onInput={(e: Event) => { boule.spin = -Number((e.target as HTMLInputElement).value); }} />
                </label>
                <button class="bl-throw" onClick={() => bouleAct.throw()}>Kasta · {Math.round(boule.power * 100)} %</button>
            </div>
            <div class="bl-bar" onPointerDown={barDown} onPointerMove={barMove} onPointerUp={barUp} onPointerCancel={barUp}>
                <div class="bl-fill" style={{ height: `${Math.round(boule.power * 100)}%` }} />
                <span>{TOUCH ? 'Dra ner\nsläpp' : 'Håll\nSpace'}</span>
            </div>
        </div>
    );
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
                {boule.on && !boule.aiming && <div class="bl-tools bl-watch" onPointerDown={stop}><button onClick={() => bouleAct.away(true)}>Kliv åt sidan</button><button class="bl-quit" onClick={() => pressLeave(leave)}>Lämna</button></div>}
                {boule.away && !!myBouleCard() && <PromptButton cls="bl-prompt" text="🟤 Tillbaka till banan" k="X" press={() => { boulePress.pressed = true; }} />}
                {boule.note && <div class="bl-note">{boule.note}</div>}
            </>
        );
    };
});
